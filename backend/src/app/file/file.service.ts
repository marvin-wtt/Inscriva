import type { File } from '#core/database/models';
import { decodeTime, isValid } from 'ulidx';
import moment from 'moment';
import logger from '#core/logger';
import { DiskStorage } from '#core/storage/disk.storage';
import { StorageRegistry } from '#core/storage/storage.registry';
import { found } from '#core/database/found';
import { inBatches } from '#core/database/batches';
import { escapeLike } from '#core/database/like';
import { models, ormTransaction } from '#core/database/orm.client';
import { extractKeyFromFieldName } from '#app/file/file.utils';
import { fileNameExtension } from '#core/storage/tmp-files';
import { isClientDisconnect } from '#utils/stream';
import ApiError from '#core/router/ApiError';
import httpStatus from 'http-status';
import { buffer } from 'node:stream/consumers';
import { optionalFilters } from '@prisma/orm-postgres/orm-client';
import { inject, injectable } from 'inversify';
import { Config } from '#core/ioc/decorators';
import type { AppConfig } from '#config';
import { Queue } from '#core/queue/Queue';
import { QueueManager } from '#core/queue/QueueManager';
import type { StorageFile } from '#core/storage/storage';
import type { MailAttachment } from '#core/mail/mail.types';
import { pickSlotFile } from '#app/file/file.utils';

type RequestFile = Express.Multer.File;

interface FileUploadJobPayload {
  id: string;
  name: string;
  originalName: string;
  type: string;
  tmpFileName: string;
  storageLocation: string;
}

interface ModelData {
  id: string;
  name: string;
}

/** The column naming what a file belongs to. */
type FileOwnerKey = Extract<keyof File, `${string}Id`>;

const NO_OWNER: Record<FileOwnerKey, null> = {
  eventId: null,
  registrationId: null,
  messageId: null,
  messageDeliveryId: null,
  messageTemplateId: null,
  newsletterMessageId: null,
  expenseId: null,
  payoutId: null,
  incomeId: null,
  fundTransferId: null,
};

// Storage removals issued at once by `deleteUnassignedFiles`.
const STORAGE_DELETE_CONCURRENCY = 25;

@injectable()
export class FileService {
  private tmpStorage: DiskStorage;
  private storageRegistry: StorageRegistry;
  private queue: Queue<FileUploadJobPayload>;

  constructor(
    @Config() private readonly config: AppConfig,
    @inject(QueueManager) queueManager: QueueManager,
  ) {
    this.tmpStorage = new DiskStorage(config.storage.tmpDir);
    this.storageRegistry = new StorageRegistry(config.storage);

    this.queue = queueManager.create<FileUploadJobPayload>('file', {
      retryDelay: 1000 * 10,
    });
  }

  startWorker() {
    this.queue.process(async (job) => {
      if (job.name === 'upload') {
        await this.uploadFile(job.payload);
        return;
      }

      throw new Error(`Unknown file job: "${job.name}"`);
    });
  }

  private mapFields = (
    file: RequestFile,
    name?: string,
    field?: string,
    locale?: string | null,
    accessLevel?: string,
  ) => {
    return {
      type: file.mimetype,
      originalName: name ?? file.originalname,
      name: file.filename,
      size: file.size,
      field: extractKeyFromFieldName(field ?? file.fieldname),
      locale: locale ?? null,
      storageLocation: this.config.storage.location,
      accessLevel,
    };
  };

  async getFileById(id: string) {
    return models().File.where({ id }).first();
  }

  private async uploadFile(payload: FileUploadJobPayload) {
    await this.storageRegistry
      .getStorage(payload.storageLocation)
      .moveToStorage(payload);

    await ormTransaction(async () => {
      const files = () => models().File.where({ name: payload.name });
      // First, on its own: a registration copying the file holds this lock, and
      // only a statement begun after its commit sees the copy (`lockProofFiles`).
      await files().select('id').forUpdate().all();
      await files().updateAndCount({
        uploadStatus: 'READY',
        encryption: this.storageRegistry.getEncryptionFormat(),
      });
    });
  }

  /** Gives files uploaded in this session, and not used yet, to their owner. */
  async assignUploads(
    ownerKey: FileOwnerKey,
    ownerId: string,
    fileIds: string[],
    sessionId: string,
  ): Promise<void> {
    if (fileIds.length === 0) {
      return;
    }

    const count = await models()
      .File.where({ ...NO_OWNER, field: sessionId })
      .where((file) => file.id.in(fileIds))
      .updateAndCount({ [ownerKey]: ownerId });
    if (count !== new Set(fileIds).size) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid file id');
    }
  }

  /**
   * Gives the owner its own rows of these files, for the same stored blobs.
   * Reads them again, as `files` can be older than a finished upload or a
   * deletion, and locks them until the caller's transaction commits the copies
   * (see `uploadFile`). Files gone by now are left out.
   */
  async copyFilesTo(
    ownerKey: FileOwnerKey,
    ownerId: string,
    files: Pick<File, 'id'>[],
  ): Promise<void> {
    if (files.length === 0) {
      return;
    }

    await ormTransaction(async () => {
      const current = await models()
        .File.where((file) => file.id.in(files.map(({ id }) => id)))
        .orderBy((file) => file.id.asc())
        .forShare()
        .all();
      if (current.length === 0) {
        return;
      }

      await models().File.createAndCount(
        current.map((file) => ({
          ...file,
          ...NO_OWNER,
          id: undefined,
          [ownerKey]: ownerId,
        })),
      );
    });
  }

  /** Makes `fileIds` the owner's complete file list: all others are detached. */
  async syncUploads(
    ownerKey: FileOwnerKey,
    ownerId: string,
    fileIds: string[],
    sessionId: string,
  ): Promise<void> {
    const owned = await this.ownedIds(ownerKey, ownerId);
    await this.detachFiles(
      ownerKey,
      ownerId,
      [...owned].filter((id) => !fileIds.includes(id)),
    );
    await this.assignUploads(
      ownerKey,
      ownerId,
      fileIds.filter((id) => !owned.has(id)),
      sessionId,
    );
  }

  /** Adds this session's uploads among `fileIds`; the others are the owner's. */
  async attachUploads(
    ownerKey: FileOwnerKey,
    ownerId: string,
    fileIds: string[],
    sessionId: string,
  ): Promise<void> {
    const owned = await this.ownedIds(ownerKey, ownerId);
    await this.assignUploads(
      ownerKey,
      ownerId,
      fileIds.filter((id) => !owned.has(id)),
      sessionId,
    );
  }

  private async ownedIds(ownerKey: FileOwnerKey, ownerId: string) {
    const files = await models()
      .File.select('id')
      .where({ [ownerKey]: ownerId })
      .all();

    return new Set<string>(files.map((file) => file.id));
  }

  public getUnreferencedModelArgs() {
    return NO_OWNER;
  }

  /**
   * Detaches exactly these files from the owner; the unassigned-file cleanup
   * removes them. For owners whose file list is not complete in one place.
   */
  async detachFiles(
    ownerKey: FileOwnerKey,
    ownerId: string,
    fileIds: string[],
  ): Promise<void> {
    if (fileIds.length === 0) {
      return;
    }

    await models()
      .File.where({ [ownerKey]: ownerId })
      .where((file) => file.id.in(fileIds))
      .updateAndCount({ [ownerKey]: null, field: null });
  }

  /**
   * Synchronizes a set of named file slots (`field = prefix + name`) for an
   * owner in one pass: each slot is pointed at its given file id, or cleared
   * when the id is `null`. The previous occupant of a changed slot is
   * detached and picked up by the unassigned-file cleanup job.
   *
   * A file is only attachable when it already occupies a slot of the same
   * namespace on this owner or is an unreferenced temp file of the given
   * session. Slots whose id could not be resolved are left untouched and
   * their names are returned so the caller can decide how to fail.
   */
  async syncFileSlots(
    ownerKey: FileOwnerKey,
    ownerId: string,
    prefix: string,
    slots: Record<string, string | null>,
    sessionId: string,
  ): Promise<string[]> {
    const entries = Object.entries(slots);
    const requestedIds = entries
      .map(([, fileId]) => fileId)
      .filter((id) => id !== null);

    const requested = requestedIds.length
      ? await models()
          .File.where((file) => file.id.in(requestedIds))
          .all()
      : [];
    const validIds = new Set<string>(
      requested
        .filter((file) =>
          file[ownerKey] === ownerId
            ? file.field?.startsWith(prefix)
            : file.field === sessionId &&
              Object.keys(NO_OWNER).every(
                (key) => file[key as FileOwnerKey] === null,
              ),
        )
        .map((file) => file.id),
    );

    const invalidNames: string[] = [];
    for (const [name, fileId] of entries) {
      if (fileId !== null && !validIds.has(fileId)) {
        invalidNames.push(name);
        continue;
      }

      const field = prefix + name;
      if (fileId !== null) {
        found(
          await models()
            .File.where({ id: fileId })
            .updateFirst({ [ownerKey]: ownerId, field }),
        );
      }
      await models()
        .File.where({ [ownerKey]: ownerId, field })
        .with(
          (files) =>
            fileId !== null && files.where((file) => file.id.neq(fileId)),
        )
        .updateAndCount({ [ownerKey]: null, field: null });
    }

    return invalidNames;
  }

  async saveModelFile(
    model: ModelData | undefined,
    file: RequestFile,
    name?: string,
    field?: string,
    locale?: string | null,
    accessLevel?: string,
    group?: string | null,
  ) {
    const originalFileName = name
      ? name + fileNameExtension(file.filename)
      : file.originalname;

    const fileData = this.mapFields(
      file,
      originalFileName,
      field,
      locale,
      accessLevel,
    );
    const modelData = model ? { [`${model.name}Id`]: model.id } : {};

    const created = await models().File.create({
      ...fileData,
      ...modelData,
      group: group ?? null,
      uploadStatus: 'PENDING',
    });

    await this.queue.add('upload', {
      id: created.id,
      name: created.name,
      originalName: created.originalName,
      type: created.type,
      storageLocation: created.storageLocation,
      tmpFileName: file.filename,
    });

    return created;
  }

  async getModelFile(modelName: string, modelId: string, id: string) {
    return models()
      .File.where({ id, [`${modelName}Id`]: modelId })
      .first();
  }

  /** The file a form slot ({_file.<slot>}) links to on a model (`pickSlotFile`). */
  async getModelFileForSlot(
    model: ModelData,
    slot: string,
    locale: string | undefined,
    group: string | null = null,
  ): Promise<File | null> {
    const files = await models()
      .File.where({ [`${model.name}Id`]: model.id })
      // As `isSameSlot`, which `pickSlotFile` then matches exactly by.
      .where((file) => file.field.ilike(escapeLike(slot)))
      .orderBy((file) => file.createdAt.desc())
      .all();

    return pickSlotFile(files, slot, locale, group);
  }

  async queryModelFiles(
    model: ModelData,
    filter: {
      name?: string;
      type?: string;
    } = {},
    options: {
      limit?: number;
      page?: number;
      sortBy?: 'id' | 'name';
      sortType?: 'asc' | 'desc';
    } = {},
  ) {
    const { limit, page, sortBy = 'name', sortType = 'desc' } = options;

    return models()
      .File.where({ [`${model.name}Id`]: model.id })
      .with(optionalFilters({ type: filter.type }))
      .with(
        (files) =>
          filter.name &&
          files.where((file) =>
            file.name.like(escapeLike(`_${filter.name ?? ''}_`) + '%'),
          ),
      )
      .orderBy((file) => file[sortBy][sortType]())
      .with((files) => limit !== undefined && files.limit(limit))
      .with(
        (files) =>
          limit !== undefined &&
          page !== undefined &&
          files.offset((page - 1) * limit),
      )
      .all();
  }

  async getFileStream(
    file: StorageFile & { uploadStatus?: File['uploadStatus'] },
  ) {
    const stream = await this.openReadStream(file);

    // Decryption/storage errors surface asynchronously, possibly before the
    // consumer (the HTTP response) attaches its own 'error'
    // listener — without one here, such an error crashes the process.
    stream.on('error', (error: Error) => {
      // Says nothing about the file, and every cancelled preview emits one —
      // reporting it is the consumer's call, not ours.
      if (isClientDisconnect(error)) {
        logger.debug(`Stream for file "${file.id}" closed by consumer`);
        return;
      }

      logger.error({ err: error }, `Error while streaming file "${file.id}"`);
    });

    return stream;
  }

  /**
   * The whole file in memory, for consumers that hold it anyway, such as mail
   * attachments: unlike a stream, nothing is left open when it goes unread.
   */
  async getFileBuffer(
    file: StorageFile & { uploadStatus?: File['uploadStatus'] },
  ): Promise<Buffer> {
    return buffer(await this.openReadStream(file));
  }

  /** Files attached to a mail under their original names, read whole. */
  async getMailAttachments(files: StorageFile[]): Promise<MailAttachment[]> {
    return Promise.all(
      files.map(async (file) => ({
        filename: file.originalName,
        content: await this.getFileBuffer(file),
        contentType: file.type,
      })),
    );
  }

  // A pending upload already sits complete in the tmp dir, so it is served
  // from there until the queue has moved it — a preview right after upload
  // works. One moved in the meantime is read from its storage instead, with
  // the record reloaded for the encryption format the move recorded.
  private async openReadStream(
    file: StorageFile & { uploadStatus?: File['uploadStatus'] },
  ) {
    if (file.uploadStatus === 'PENDING') {
      try {
        return await this.tmpStorage.openReadStream(file);
      } catch (error) {
        if (
          !(error instanceof ApiError) ||
          error.statusCode !== httpStatus.NOT_FOUND
        ) {
          throw error;
        }
      }
      file = (await this.getFileById(file.id)) ?? file;
    }

    return this.storageRegistry
      .getStorage(file.storageLocation)
      .openReadStream(file);
  }

  async updateFile(
    id: string,
    data: {
      name?: string;
      field?: string;
      locale?: string | null;
      group?: string | null;
      accessLevel?: string;
    },
  ) {
    return found(
      await models().File.where({ id }).updateFirst({
        originalName: data.name,
        field: data.field,
        locale: data.locale,
        group: data.group,
        accessLevel: data.accessLevel,
      }),
    );
  }

  async deleteFile(id: string) {
    const file = found(await models().File.where({ id }).deleteFirst());

    // Check if other files still reference the file on the disk
    const { remainingReferences } = await models()
      .File.where({ name: file.name })
      .aggregate((rows) => ({ remainingReferences: rows.count() }));

    // Only delete the file if no further references are present
    if (remainingReferences > 0) {
      return;
    }

    const storage = this.storageRegistry.getStorage(file.storageLocation);
    try {
      await storage.removeFile(file.name);
    } catch (e) {
      // Do not throw an error because the operation seems successfully to the user anyway
      logger.error({ err: e }, `Error while deleting file: ${file.name}.`);
    }
  }

  /**
   * Duplicates the file models without model relationship so that they can be attached to a new model by another request
   */
  async duplicateFiles(files: File[], sessionId: string) {
    return files.length > 0
      ? models().File.createAll(
          files.map((file) => this.sharedCopyData(file, sessionId)),
        )
      : [];
  }

  /**
   * A new File row for the same stored blob: storage removes the blob only
   * once no row names it (`deleteFile`, `deleteUnassignedFiles`).
   */
  sharedCopyData(file: File, field: string) {
    return {
      name: file.name,
      originalName: file.originalName,
      type: file.type,
      size: file.size,
      locale: file.locale,
      accessLevel: file.accessLevel,
      storageLocation: file.storageLocation,
      uploadStatus: file.uploadStatus,
      // Same blob, so the same encryption format.
      encryption: file.encryption,
      field,
    };
  }

  /**
   * Removes the stored files no row points at. Storage is listed before the
   * rows are read: an upload's row exists before its file is stored, so every
   * listed file still in use has its row by then. The other way round, a file
   * uploaded in between would be deleted.
   */
  async deleteUnreferencedFiles(): Promise<
    { location: string; count: number }[]
  > {
    // Only locations with rows: storage none points at is left alone.
    const locations = await models()
      .File.select('storageLocation')
      .where((file) => file.storageLocation.in(['disk', 's3']))
      .distinct('storageLocation')
      .all();

    const deletions: { location: string; count: number }[] = [];

    for (const { storageLocation: location } of locations) {
      const storage = this.storageRegistry.getStorage(location);
      const storedNames = await storage.getFileNames();

      const files = await models()
        .File.select('name')
        .where({ storageLocation: location })
        .all();
      const usedNames = new Set<string>(files.map((file) => file.name));
      const unused = storedNames.filter((name) => !usedNames.has(name));

      await Promise.all(unused.map((name) => storage.removeFile(name)));

      deletions.push({ location, count: unused.length });
    }

    return deletions;
  }

  async deleteUnassignedFiles(): Promise<void> {
    const minAge = moment().subtract(1, 'day').toDate();

    const files = await models()
      .File.select('id', 'name', 'storageLocation')
      .where(NO_OWNER)
      .where((file) => file.createdAt.lt(minAge))
      .all();

    // Delete files from database first so that the files can no longer be accessed.
    let count = 0;
    for (const batch of inBatches(files)) {
      const fileIds = batch.map((file) => file.id);
      count += await models()
        // Just verify that it is really unassigned to avoid race conditions
        .File.where(NO_OWNER)
        .where((file) => file.id.in(fileIds))
        .deleteAndCount();
    }

    logger.info(
      `Deleted ${count.toString()} unassigned file record(s) from database`,
    );

    // Check if any file is still referenced by another model
    const usedNames = new Set<string>();
    for (const batch of inBatches(files)) {
      const fileNames = batch.map((file) => file.name);
      const used = await models()
        .File.select('name')
        .where((file) => file.name.in(fileNames))
        .all();
      used.forEach((file) => usedNames.add(file.name));
    }

    // Delete files from storage that are no longer in use. Batched because a
    // bulk unassignment can orphan thousands of files at once, and settled
    // rather than all-or-nothing so one failure cannot hide the rest — a blob
    // left behind is swept by `deleteUnreferencedFiles`.
    const orphans = files.filter((file) => !usedNames.has(file.name));

    let deletedCount = 0;
    for (const batch of inBatches(orphans, STORAGE_DELETE_CONCURRENCY)) {
      const results = await Promise.allSettled(
        batch.map((file) =>
          this.storageRegistry
            .getStorage(file.storageLocation)
            .removeFile(file.name),
        ),
      );

      results.forEach((settled, index) => {
        if (settled.status === 'rejected') {
          logger.error(
            `Failed to remove file ${batch[index]?.name ?? '??'} from storage. ${String(settled.reason)}`,
          );
        } else {
          deletedCount++;
        }
      });
    }

    logger.info(
      `Deleted ${deletedCount.toString()} unreferenced file(s) from storage`,
    );
  }

  async deleteTempFiles(): Promise<number> {
    const fileNames = await this.tmpStorage.getFileNames();
    const currentTime = Date.now();

    // Tmp files that are still the only copy of an upload which has not yet
    // reached storage — e.g. the storage provider is temporarily unavailable
    // and the upload job is still being retried (or awaiting an admin retry).
    // Their tmp name matches the File row's `name`, so preserving them lets
    // the upload recover once storage is reachable again instead of the file
    // being lost to cleanup. Encryption staging files (`<name>.<uuid>.enc`)
    // never match a File name, so orphaned ones are still pruned.
    const pendingUploads = await models()
      .File.select('name')
      .where({ uploadStatus: 'PENDING' })
      .all();
    const pendingNames = new Set<string>(
      pendingUploads.map((file) => file.name),
    );

    const getFileCreationTime = (fileName: string) => {
      const id = fileName.split('.')[0];

      return isValid(id) ? decodeTime(id) : 0;
    };

    const isOlderThanOneHour = (fileName: string): boolean => {
      const time = getFileCreationTime(fileName);
      const timeDifference = currentTime - time;
      const oneHourInMilliseconds = 60 * 60 * 1000;

      return timeDifference > oneHourInMilliseconds;
    };

    const isExpired = (fileName: string): boolean =>
      isOlderThanOneHour(fileName) && !pendingNames.has(fileName);

    const results = await Promise.all(
      fileNames
        .filter(isExpired)
        .map((fileName) => this.tmpStorage.removeFile(fileName)),
    );

    return results.length;
  }

  public async getOverviewCounts() {
    return models().File.aggregate((files) => ({ total: files.count() }));
  }

  public async close() {
    await this.queue.close();
  }
}
