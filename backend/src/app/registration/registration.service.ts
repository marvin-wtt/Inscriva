import ApiError from '#core/router/ApiError';
import httpStatus from 'http-status';
import { notRetentionPurged } from '#app/event/event.util';
import {
  Prisma,
  type File,
  type InternalField,
  type Registration,
} from '#generated/prisma/client.js';
import type {
  EventForRegistration,
  EventWithFreePlaces,
} from '#app/event/event.types';
import {
  fileLinkLocale,
  sensitiveInternalFields,
  type InternalFieldDefinition,
} from '@inscriva/common/form';
import { computeAmountDue } from '@inscriva/common/domain/payment';
import { eventGroupFields } from '@inscriva/common/domain/event';
import { assertAmountWithinLimit } from './registration.price-check.js';
import { checkDisplayed } from './registration.displayed.js';
import { assertReviewConfirmed } from './registration.review.js';
import { formVersionOf } from '#app/event/event.form-version';
import {
  RegistrationForm,
  registrationForms,
} from '#app/registration/registration.form';
import { BaseService } from '#core/base/BaseService';
import {
  CUSTOM_FILE_FIELD_PREFIX,
  PROOF_FILE_FIELD_PREFIX,
  customFileSlots,
  linkedProofFiles,
  lockProofFiles,
  mergeCustomData,
} from '#app/registration/registration.helper';
import {
  validateInternalValues,
  withoutInternalValues,
} from '#app/registration/registration.internalFields';
import { InternalFieldDefinitions } from '#app/internalField/internal-field.definitions';
import { registrationColumns } from '#app/registration/registration.columns';
import { initialStatus } from '#app/registration/registration.status';
import { inject, injectable } from 'inversify';
import { FileService } from '#app/file/file.service';
import { AuditService } from '#app/audit/audit.service';
import type {
  PaymentSettlement,
  ProofRecords,
  ProofWordings,
  RegistrationDeleteReason,
  RegistrationDisplayed,
  RegistrationUpdateData,
} from '@inscriva/common/entities';
import { PaymentService } from '#app/payment/payment.service';
import { metrics } from '#core/metrics/metrics.registry';
import {
  type AuditedRegistration,
  registrationAuditPolicy,
} from '#app/registration/registration.audit';
import type { PrismaTransaction } from '#core/database/transaction';
import { isRecordNotFound } from '#core/database/errors';
import { batchesById } from '#core/database/batches';
import { nextPaymentReference } from '#app/finance/finance.sequence';
import {
  PrivacyNoticeService,
  type PrivacyNoticeStamp,
} from '#app/privacyNotice/privacy-notice.service';
import type { RegistrationExportData } from '#app/registration/registration.export';
import { assertConsentsGiven } from './registration.privacy.js';

/** Registrations read per round trip by the bulk operations. */
const BATCH_SIZE = 100;

/** What the bulk operations read of a registration. */
const BULK_REGISTRATION_SELECT = {
  id: true,
  data: true,
  locale: true,
  group: true,
} as const satisfies Prisma.RegistrationSelect;

/** A submission validation accepted, as the controller hands it over. */
export interface NewRegistration extends Pick<
  Registration,
  'locale' | 'group'
> {
  /** Loaded by validation, in the locale and for the group it resolved. */
  form: RegistrationForm;
  /** The form's upload session, whose files the registration takes over. */
  uploadSessionId: string;
  /** What the form showed, only compared (`checkDisplayed`). */
  displayed?: RegistrationDisplayed | undefined;
}

/** What a submission is checked and priced by, ahead of its transaction. */
interface PreparedSubmission {
  columns: ReturnType<typeof registrationColumns>;
  quotedAmount: number;
  proof: ProofRecords;
  /** The browser's proof wording where it differed: flags it for review. */
  displayedProof: ProofWordings | null;
  privacyStamp: PrivacyNoticeStamp;
  /** The files the proof texts linked to, by slot, to be kept. */
  proofFiles: Map<string, File>;
}

/** The create uses relation connects throughout, so the stamp must too. */
function connectVersion(id: string | null) {
  return id ? { connect: { id } } : undefined;
}

const registrationsCreated = metrics.counter<'status'>({
  name: 'inscriva.registrations.created',
  description:
    'Registrations submitted, by the status they started in: accepted, ' +
    'pending or waitlisted. A drop to zero while registration is open means ' +
    'the form is broken even if every request succeeds.',
  unit: '{registration}',
  labels: ['status'],
});

@injectable()
export class RegistrationService extends BaseService {
  /**
   * `files` is the read model for custom file slots: the slot assignments
   * live solely on the File rows (`field = 'custom:<slot>'`) and are projected
   * into the resource's `files` record on read; the kept proof files are
   * projected the same way.
   */
  private readonly registrationInclude = {
    bed: { include: { room: true } },
    files: {
      select: { id: true, field: true, originalName: true },
      where: {
        OR: [
          { field: { startsWith: CUSTOM_FILE_FIELD_PREFIX } },
          { field: { startsWith: PROOF_FILE_FIELD_PREFIX } },
        ],
      },
    },
  } satisfies Prisma.RegistrationInclude;

  constructor(
    @inject(FileService) private readonly fileService: FileService,
    @inject(PrivacyNoticeService)
    private readonly privacyNoticeService: PrivacyNoticeService,
    @inject(AuditService) private readonly audit: AuditService,
    @inject(PaymentService) private readonly paymentService: PaymentService,
    @inject(InternalFieldDefinitions)
    private readonly internalFields: InternalFieldDefinitions,
  ) {
    super();
  }

  async getRegistrationById(eventId: string, id: string) {
    return this.prisma.registration.findFirst({
      where: { id, eventId },
      include: this.registrationInclude,
    });
  }

  async getRegistrationsByIds(eventId: string, ids: string[]) {
    return this.prisma.registration.findMany({
      where: {
        id: { in: ids },
        eventId,
        status: { not: 'PENDING' },
      },
      include: this.registrationInclude,
    });
  }

  async getRegistrationWithEventById(id: string) {
    return this.prisma.registration.findUnique({
      where: { id },
      include: {
        ...this.registrationInclude,
        event: { select: { id: true } },
      },
    });
  }

  async queryRegistrations(eventId: string) {
    return this.prisma.registration.findMany({
      where: { eventId },
      orderBy: { id: 'asc' },
      include: this.registrationInclude,
    });
  }

  async getOverviewCounts() {
    const total = await this.prisma.registration.count();

    return { total };
  }

  async createRegistration(
    event: EventForRegistration,
    input: NewRegistration,
  ) {
    const submission = await this.prepareSubmission(event, input);

    const registration = await this.transaction(
      async (tx) => {
        // Concurrent registrations of the event queue on this row lock, so
        // the capacity count below sees every one committed before it.
        const paymentReference = await nextPaymentReference(tx, event.id);
        const status = await initialStatus(tx, event, {
          role: submission.columns.role,
          group: input.group,
          flagged: submission.displayedProof !== null,
        });

        const proofFiles = await lockProofFiles(tx, submission.proofFiles);

        const registration = await tx.registration.create({
          data: this.toCreateInput(event, input, submission, {
            status,
            paymentReference,
            proofFiles,
          }),
        });

        // After the insert, never before: its foreign key holds the event row
        // (KEY SHARE), so a deletion (FOR UPDATE) either waits for this commit
        // and deletes it too, or committed first and this read sees it.
        await assertNotPurged(tx, event.id);

        // Submitted through the public form: never attributed to a manager
        // who may happen to share the session.
        await this.audit.created(registrationAuditPolicy, registration, {
          actorId: null,
        });

        return registration;
      },
      // Not Serializable: in Postgres every registration queued behind the
      // counter lock would then fail with a serialization error instead.
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        retryOnConflict: true,
      },
    );

    registrationsCreated.add(1, { status: registration.status.toLowerCase() });

    return registration;
  }

  /**
   * Everything a submission is checked and priced by, resolved before the
   * transaction: these are reads of published state.
   */
  private async prepareSubmission(
    event: EventForRegistration,
    input: NewRegistration,
  ): Promise<PreparedSubmission> {
    const { form, group, displayed } = input;
    // Stored whether or not anyone is asked to pay: it is what this person
    // agreed to, at its group's price.
    const quotedAmount = computeAmountDue(event, form.paymentAmounts(), group);
    assertAmountWithinLimit(quotedAmount);

    const proof = form.proofRecords();
    const displayedProof = checkDisplayed(
      event.id,
      {
        formVersion: formVersionOf(event),
        total: quotedAmount,
        waitingList: eventGroupFields(event, group).waitingList,
        proof,
      },
      displayed,
    );

    // Sensitive answers need the consent they rest on (architecture/privacy.md,
    // 5), checked against the notice this person was shown.
    const { stamp, notice } =
      await this.privacyNoticeService.getNoticeForRegistration(
        event.id,
        event.organizationId,
      );
    assertConsentsGiven(form, notice);

    return {
      columns: registrationColumns(form),
      quotedAmount,
      proof,
      displayedProof,
      privacyStamp: stamp,
      // From the slot files the version was computed from, so what is kept
      // is what the form linked to.
      proofFiles: linkedProofFiles(
        event,
        form.proofShownTexts(),
        fileLinkLocale(form.locale),
        group,
      ),
    };
  }

  private toCreateInput(
    event: EventWithFreePlaces,
    input: NewRegistration,
    submission: PreparedSubmission,
    {
      proofFiles,
      ...assigned
    }: Pick<Registration, 'status' | 'paymentReference'> & {
      proofFiles: Map<string, File>;
    },
  ): Prisma.RegistrationCreateInput {
    const { columns, quotedAmount, proof, displayedProof, privacyStamp } =
      submission;

    return {
      ...columns,
      ...assigned,
      locale: input.locale,
      group: input.group,
      data: input.form.data,
      quotedAmount,
      currency: event.currency,
      proofRecords: Object.keys(proof).length > 0 ? proof : undefined,
      displayedProofRecords: displayedProof ?? undefined,
      platformPrivacyPolicy: connectVersion(
        privacyStamp.platformPrivacyPolicyVersionId,
      ),
      organizationPrivacyNotice: connectVersion(
        privacyStamp.organizationPrivacyNoticeVersionId,
      ),
      eventPrivacyNotice: connectVersion(
        privacyStamp.eventPrivacyNoticeVersionId,
      ),
      event: { connect: { id: event.id } },
      files: {
        ...this.fileService.getFileConnectInput(
          input.form.getFileIds(),
          input.uploadSessionId,
        ),
        create: [...proofFiles].map(([slot, file]) =>
          this.fileService.sharedCopyData(file, PROOF_FILE_FIELD_PREFIX + slot),
        ),
      },
    };
  }

  async updateRegistrationById(
    event: EventWithFreePlaces,
    registrationId: string,
    update: RegistrationUpdateData,
    sessionId: string,
  ) {
    return this.transaction(async (tx) => {
      const editsInternal = !!update.customData || !!update.customFiles;
      if (editsInternal) {
        await this.internalFields.lockShared(tx, event.id);
      }
      // Two edits of different internal fields must both survive the merge.
      await this.lockRegistration(tx, registrationId);
      const internal = editsInternal
        ? validateInternalValues(
            await this.internalFields.ofEvent(event.id),
            update,
          )
        : undefined;
      const before = await tx.registration.findUniqueOrThrow({
        where: { id: registrationId },
      });
      assertReviewConfirmed(before, update.status, update.confirmProofMismatch);

      const answers = update.data
        ? answersUpdate(event, before, update.data, update.group)
        : undefined;
      const sensitive = !!answers?.sensitive || !!internal?.sensitive;
      const customFilesBefore = internal?.customFiles
        ? await this.syncCustomFiles(
            tx,
            registrationId,
            internal.customFiles,
            sessionId,
          )
        : undefined;
      const files = answers
        ? await this.syncFormFiles(tx, registrationId, answers.files, sessionId)
        : undefined;

      const after = await tx.registration
        .update({
          where: {
            id: registrationId,
            // Sensitive answers deleted for good never come back through an
            // edit (architecture/privacy.md, 8). Part of the write, so a
            // deletion that started since is caught too.
            ...(sensitive ? { event: notRetentionPurged } : {}),
          },
          data: {
            ...answers?.columns,
            data: answers?.data,
            customData:
              internal?.customData &&
              (mergeCustomData(
                before.customData,
                internal.customData,
              ) as Prisma.InputJsonObject),
            status: update.status,
            group: update.group,
            files,
          },
          include: this.registrationInclude,
        })
        .catch((error: unknown) => {
          // The registration was read above, so a miss is the purge filter.
          throw sensitive && isRecordNotFound(error)
            ? sensitiveDataPurgedError()
            : error;
        });

      await this.audit.updated(
        registrationAuditPolicy,
        withCustomFiles(before, customFilesBefore),
        withCustomFiles(
          after,
          customFilesBefore && {
            ...customFilesBefore,
            ...internal?.customFiles,
          },
        ),
      );

      return after;
    });
  }

  /** Taken before the first read, so that read sees the latest version. */
  private async lockRegistration(
    tx: PrismaTransaction,
    registrationId: string,
  ): Promise<void> {
    await tx.$queryRaw`SELECT id FROM registrations WHERE id = ${registrationId} FOR UPDATE`;
  }

  /** Assigns custom file slots; returns the assignments they replaced. */
  private async syncCustomFiles(
    tx: PrismaTransaction,
    registrationId: string,
    slots: Record<string, string | null>,
    sessionId: string,
  ): Promise<Record<string, string>> {
    const previous = await this.customFileSlots(tx, registrationId);

    const invalidSlots = await this.fileService.syncFileSlots(
      tx,
      'registrationId',
      registrationId,
      CUSTOM_FILE_FIELD_PREFIX,
      slots,
      sessionId,
    );
    if (invalidSlots.length > 0) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        `Invalid file for custom file field(s): ${invalidSlots.join(', ')}`,
      );
    }

    return previous;
  }

  private async customFileSlots(
    tx: PrismaTransaction,
    registrationId: string,
  ): Promise<Record<string, string>> {
    const files = await tx.file.findMany({
      where: {
        registrationId,
        field: { startsWith: CUSTOM_FILE_FIELD_PREFIX },
      },
      select: { id: true, field: true },
    });

    return customFileSlots(files);
  }

  async getNamesByIds(
    eventId: string,
    ids: string[],
  ): Promise<Map<string, string>> {
    const registrations = await this.prisma.registration.findMany({
      where: { eventId, id: { in: ids } },
      select: { id: true, firstName: true, lastName: true },
    });

    return new Map(
      registrations.map(({ id, firstName, lastName }) => [
        id,
        [firstName, lastName].filter(Boolean).join(' '),
      ]),
    );
  }

  /**
   * Everything stored about one registration, for an access or portability
   * request (Art. 15, 20). The history leaves out who acted: staff names are
   * other people's data (Art. 15(4)).
   */
  async getExportData(
    eventId: string,
    registrationId: string,
  ): Promise<RegistrationExportData | null> {
    const registration = await this.prisma.registration.findFirst({
      where: { id: registrationId, eventId },
      include: {
        bed: { include: { room: true } },
        files: {
          where: { uploadStatus: 'READY' },
          orderBy: { createdAt: 'asc' },
        },
        payments: { orderBy: [{ paidOn: 'asc' }, { createdAt: 'asc' }] },
        paymentRequests: { orderBy: [{ requestedAt: 'asc' }, { id: 'asc' }] },
        deliveries: { orderBy: { createdAt: 'asc' } },
        choreAssignmentMembers: {
          include: { choreAssignment: { include: { chore: true } } },
        },
        organizationPrivacyNotice: true,
        eventPrivacyNotice: true,
        platformPrivacyPolicy: true,
      },
    });
    if (!registration) {
      return null;
    }

    const history = await this.audit.listForRegistration(
      eventId,
      registrationId,
    );

    return { registration, history: history.reverse() };
  }

  /** Records that a registration's data was handed out (Art. 5(2)). */
  async recordExport(registration: Registration): Promise<void> {
    await this.audit.recordFor(
      registrationAuditPolicy,
      'exported',
      registration,
    );
  }

  async deleteRegistration(
    registration: Registration,
    reason?: RegistrationDeleteReason,
    settlement?: PaymentSettlement,
  ) {
    await this.transaction(async (tx) => {
      // Its payments stay as the accounting record (architecture/payments.md).
      await this.paymentService.settleForDeletion(registration, settlement);
      const deleted = await tx.registration.delete({
        where: { id: registration.id },
      });

      await this.audit.deleted(registrationAuditPolicy, deleted, {
        details: { reason },
      });
    });
  }

  async updateRegistrationsComputedDataByEvent(event: EventWithFreePlaces) {
    const formFor = registrationForms(event);

    // A batch at a time: in parallel within one, bounded in memory overall.
    for await (const batch of this.registrationBatchesOfEvent(event.id)) {
      await Promise.all(
        batch.map((registration) =>
          this.prisma.registration.update({
            where: { id: registration.id },
            data: formFor(registration, registrationColumns),
          }),
        ),
      );
    }
  }

  /**
   * Clears the answers to special-category questions and the values of
   * sensitive internal fields in every registration of the event, and detaches
   * the files uploaded to them; the file cleanup removes those. No mails, no audit entry per registration. Returns how many changed.
   */
  async clearSensitiveAnswers(event: EventWithFreePlaces): Promise<number> {
    const formFor = registrationForms(event);
    const sensitiveFields = sensitiveInternalFields(
      await this.internalFields.ofEvent(event.id),
    );
    let cleared = 0;

    for await (const batch of this.registrationBatchesOfEvent(event.id)) {
      for (const { id } of batch) {
        if (await this.clearSensitiveAnswersOf(formFor, sensitiveFields, id)) {
          cleared++;
        }
      }
    }

    return cleared;
  }

  /**
   * One registration of `clearSensitiveAnswers`, locked while it is read and
   * written, so an edit saved meanwhile is neither overwritten nor lost.
   * Returns whether anything was cleared.
   */
  private async clearSensitiveAnswersOf(
    formFor: ReturnType<typeof registrationForms>,
    sensitiveFields: readonly InternalFieldDefinition[],
    registrationId: string,
  ): Promise<boolean> {
    return this.transaction(async (tx) => {
      await this.lockRegistration(tx, registrationId);
      const registration = await tx.registration.findUnique({
        where: { id: registrationId },
        select: {
          ...BULK_REGISTRATION_SELECT,
          proofRecords: true,
          customData: true,
        },
      });
      if (!registration) {
        return false;
      }

      const customData = withoutInternalValues(
        registration.customData,
        sensitiveFields,
      );
      const customFiles = await this.customFileSlots(tx, registrationId);
      const internalFiles = sensitiveFields.flatMap(
        ({ key }) => customFiles[key] ?? [],
      );
      const cleared = formFor(registration, (form) => {
        // Read before the response is cleared: entry paths need its panels.
        const proofRecords = registration.proofRecords
          ? form.withoutSensitiveProof(
              registration.proofRecords as unknown as ProofRecords,
            )
          : null;
        if (form.sensitiveAnswers().length === 0 && !proofRecords) {
          return null;
        }
        // Columns and files are read off the cleared response, so no copy of
        // an answer stays.
        const previous = form.getFileIds();
        const data = form.withoutSensitiveAnswers();

        return {
          data: {
            ...registrationColumns(form),
            data,
            ...(proofRecords ? { proofRecords } : {}),
          },
          removed: removedFiles({ previous, next: form.getFileIds() }),
        };
      });
      if (!cleared && !customData && internalFiles.length === 0) {
        return false;
      }

      await tx.registration.update({
        where: { id: registrationId },
        data: {
          ...cleared?.data,
          ...(customData ? { customData } : {}),
        },
      });
      await this.fileService.detachFiles(tx, 'registrationId', registrationId, [
        ...(cleared?.removed ?? []),
        ...internalFiles,
      ]);

      return true;
    });
  }

  /** Whether any registration of the event holds a value or file for the field. */
  async holdsInternalValues(field: InternalFieldRow): Promise<boolean> {
    if (field.type === 'FILE') {
      const files = await this.db.file.count({
        where: internalFilesWhere(field),
      });
      return files > 0;
    }

    return (await this.internalValues(field)).length > 0;
  }

  /** The values the event's registrations hold for the field. */
  async internalValues({
    eventId,
    key,
  }: Pick<InternalFieldRow, 'eventId' | 'key'>): Promise<unknown[]> {
    const registrations = await this.db.registration.findMany({
      where: { eventId, customData: { not: Prisma.DbNull } },
      select: { customData: true },
    });

    return registrations
      .map(({ customData }) => customData?.[key])
      .filter((value) => value !== undefined);
  }

  /**
   * Removes the field's values, or detaches its files (the file cleanup
   * removes those), in every registration of the event. Returns how many held
   * one. No audit entry per registration.
   */
  async clearInternalField(
    tx: PrismaTransaction,
    field: InternalFieldRow,
  ): Promise<number> {
    if (field.type !== 'FILE') {
      return tx.$executeRaw`
        UPDATE registrations SET custom_data = custom_data - ${field.key}::text
        WHERE event_id = ${field.eventId}
          AND custom_data ? ${field.key}`;
    }

    const files = await tx.file.findMany({
      where: internalFilesWhere(field),
      select: { id: true, registrationId: true },
    });
    for (const { id, registrationId } of files) {
      if (registrationId) {
        await this.fileService.detachFiles(
          tx,
          'registrationId',
          registrationId,
          [id],
        );
      }
    }

    return files.length;
  }

  /** Detaches the uploads a changed response removed and connects its new ones. */
  private async syncFormFiles(
    tx: PrismaTransaction,
    registrationId: string,
    files: FileChange,
    sessionId: string,
  ) {
    await this.fileService.detachFiles(
      tx,
      'registrationId',
      registrationId,
      removedFiles(files),
    );

    return this.fileService.fileConnections(
      'registrationId',
      registrationId,
      files.next,
      sessionId,
    );
  }

  /** The event's registrations, read in batches by id. */
  private registrationBatchesOfEvent(eventId: string) {
    return batchesById(
      (page) =>
        this.prisma.registration.findMany({
          ...page,
          where: { eventId, ...page.where },
          select: BULK_REGISTRATION_SELECT,
        }),
      BATCH_SIZE,
    );
  }

  /**
   * Deletes every registration of the event in one statement, within the
   * caller's transaction if there is one. Bed assignments, files and audit
   * entries are only detached. No mails, no audit entry per registration.
   * Returns how many were deleted.
   */
  async deleteRegistrationsForEvent(eventId: string): Promise<number> {
    const { count } = await this.db.registration.deleteMany({
      where: { eventId },
    });

    return count;
  }
}

/**
 * The columns, answers and files a changed response leads to. Read as the form
 * it was answered in: the group's `{event.*}` values and the locale can change
 * what the form shows and computes.
 */
function answersUpdate(
  event: EventWithFreePlaces,
  before: Registration,
  data: Record<string, unknown>,
  group: string | null | undefined,
) {
  const form = new RegistrationForm(
    event,
    group ?? before.group,
    before.locale,
  );
  // Read before the new response replaces it, to tell what it removed.
  const previous = form.load(before.data).getFileIds();
  form.load(data);

  return {
    columns: registrationColumns(form),
    // Stored as the form leaves it, like a new registration.
    data: form.data,
    files: { previous, next: form.getFileIds() } satisfies FileChange,
    sensitive: form.sensitiveAnswers().length > 0,
  };
}

/** Adds custom file slots to an audited snapshot, when the update set any. */
function withCustomFiles(
  registration: Registration,
  customFiles: AuditedRegistration['customFiles'],
): AuditedRegistration {
  return customFiles ? { ...registration, customFiles } : registration;
}

function sensitiveDataPurgedError(): ApiError {
  return new ApiError(
    httpStatus.CONFLICT,
    'Sensitive data of this event is deleted or being deleted, so it cannot be entered again. If the deletion was interrupted, finish it on the Data page first.',
  );
}

/** Deleted data is never restored (architecture/privacy.md, 8). */
async function assertNotPurged(
  tx: PrismaTransaction,
  eventId: string,
): Promise<void> {
  const open = await tx.event.count({
    where: { id: eventId, ...notRetentionPurged },
  });
  if (open === 0) {
    throw new ApiError(
      httpStatus.CONFLICT,
      'Registration data of this event was deleted; it takes no registrations.',
    );
  }
}

type InternalFieldRow = Pick<InternalField, 'eventId' | 'key' | 'type'>;

function internalFilesWhere(field: InternalFieldRow): Prisma.FileWhereInput {
  return {
    registration: { eventId: field.eventId },
    field: CUSTOM_FILE_FIELD_PREFIX + field.key,
  };
}

/** The uploads a response's file questions read, before and after a change. */
interface FileChange {
  previous: string[];
  next: string[];
}

/**
 * The uploads a change removed. Only these are detached: one the form doesn't
 * read any more (its question removed since) stays with the response, like its
 * other answers, until the registration is deleted (architecture/privacy.md, 8).
 */
function removedFiles({ previous, next }: FileChange): string[] {
  const kept = new Set(next);
  return previous.filter((id) => !kept.has(id));
}
