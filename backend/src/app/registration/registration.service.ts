import ApiError from '#core/router/ApiError';
import httpStatus from 'http-status';
import { notRetentionPurged } from '#app/event/event.util';
import { or } from '@prisma/orm-postgres/orm-client';
import type { File, InternalField, Registration } from '#core/database/models';
import type { RegistrationWithBed } from '#app/registration/registration.resource';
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
import { found } from '#core/database/found';
import {
  type ModelFilter,
  models,
  ormTransaction,
} from '#core/database/orm.client';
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

/**
 * `files` is the read model for custom file slots: the slot assignments live
 * solely on the File rows (`field = 'custom:<slot>'`) and are projected into
 * the resource's `files` record on read; the kept proof files are projected
 * the same way.
 */
const registrations = () =>
  models()
    .Registration.include('bed', (bed) => bed.include('room'))
    .include('files', (files) =>
      files
        .select('id', 'field', 'originalName')
        .where((file) =>
          or(
            file.field.like(`${CUSTOM_FILE_FIELD_PREFIX}%`),
            file.field.like(`${PROOF_FILE_FIELD_PREFIX}%`),
          ),
        ),
    );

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
export class RegistrationService {
  constructor(
    @inject(FileService) private readonly fileService: FileService,
    @inject(PrivacyNoticeService)
    private readonly privacyNoticeService: PrivacyNoticeService,
    @inject(AuditService) private readonly audit: AuditService,
    @inject(PaymentService) private readonly paymentService: PaymentService,
    @inject(InternalFieldDefinitions)
    private readonly internalFields: InternalFieldDefinitions,
  ) {}

  async getRegistrationById(
    eventId: string,
    id: string,
  ): Promise<RegistrationWithBed | null> {
    return registrations().where({ id, eventId }).first();
  }

  async getRegistrationsByIds(
    eventId: string,
    ids: string[],
  ): Promise<RegistrationWithBed[]> {
    return registrations()
      .where({ eventId })
      .where((registration) => registration.id.in(ids))
      .where((registration) => registration.status.neq('PENDING'))
      .orderBy((registration) => registration.id.asc())
      .all();
  }

  /** Not scoped to an event: for the file guard, which starts from a file. */
  async findRegistration(id: string): Promise<RegistrationWithBed | null> {
    return registrations().where({ id }).first();
  }

  async queryRegistrations(eventId: string): Promise<RegistrationWithBed[]> {
    return registrations()
      .where({ eventId })
      .orderBy((registration) => registration.id.asc())
      .all();
  }

  async getOverviewCounts() {
    return models().Registration.aggregate((rows) => ({ total: rows.count() }));
  }

  async createRegistration(
    event: EventForRegistration,
    input: NewRegistration,
  ): Promise<Registration> {
    const submission = await this.prepareSubmission(event, input);

    const registration = await ormTransaction(
      async () => {
        // Concurrent registrations of the event queue on this row lock, so
        // the capacity count below sees every one committed before it.
        const paymentReference = await nextPaymentReference(event.id);
        const status = await initialStatus(event, {
          role: submission.columns.role,
          group: input.group,
          flagged: submission.displayedProof !== null,
        });

        const proofFiles = await lockProofFiles(submission.proofFiles);

        const registration = await models().Registration.create(
          this.toCreateInput(event, input, submission, {
            status,
            paymentReference,
          }),
        );
        await this.fileService.assignUploads(
          'registrationId',
          registration.id,
          input.form.getFileIds(),
          input.uploadSessionId,
        );
        if (proofFiles.size > 0) {
          await models().File.createAndCount(
            [...proofFiles].map(([slot, file]) => ({
              ...this.fileService.sharedCopyData(
                file,
                PROOF_FILE_FIELD_PREFIX + slot,
              ),
              registrationId: registration.id,
            })),
          );
        }

        // After the insert, never before: its foreign key holds the event row
        // (KEY SHARE), so a deletion (FOR UPDATE) either waits for this commit
        // and deletes it too, or committed first and this read sees it.
        await assertNotPurged(event.id);

        // Submitted through the public form: never attributed to a manager
        // who may happen to share the session.
        await this.audit.created(registrationAuditPolicy, registration, {
          actorId: null,
        });

        return registration;
      },
      // At the default isolation level, not Serializable: every registration
      // queued behind the counter lock would then fail instead.
      { retryOnConflict: true },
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
    assigned: Pick<Registration, 'status' | 'paymentReference'>,
  ) {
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
      ...privacyStamp,
      eventId: event.id,
    };
  }

  async updateRegistrationById(
    event: EventWithFreePlaces,
    registrationId: string,
    update: RegistrationUpdateData,
    sessionId: string,
  ): Promise<RegistrationWithBed> {
    return ormTransaction(async () => {
      const editsInternal = !!update.customData || !!update.customFiles;
      if (editsInternal) {
        await this.internalFields.lockShared(event.id);
      }
      // Two edits of different internal fields must both survive the merge.
      const before = found(await this.lockRegistration(registrationId));
      const internal = editsInternal
        ? validateInternalValues(
            await this.internalFields.ofEvent(event.id),
            update,
          )
        : undefined;
      assertReviewConfirmed(before, update.status, update.confirmProofMismatch);

      const answers = update.data
        ? answersUpdate(event, before, update.data, update.group)
        : undefined;
      const sensitive = !!answers?.sensitive || !!internal?.sensitive;
      const customFilesBefore = internal?.customFiles
        ? await this.syncCustomFiles(
            registrationId,
            internal.customFiles,
            sessionId,
          )
        : undefined;
      if (answers) {
        await this.syncFormFiles(registrationId, answers.files, sessionId);
      }

      const after = await registrations()
        .where({ id: registrationId })
        // Sensitive answers deleted for good never come back through an
        // edit (architecture/privacy.md, 8). Part of the write, so a
        // deletion that started since is caught too.
        .with(
          (rows) =>
            sensitive &&
            rows.where((row) => row.event.some(notRetentionPurged)),
        )
        .updateFirst({
          ...answers?.columns,
          data: answers?.data,
          customData:
            internal?.customData &&
            mergeCustomData(before.customData, internal.customData),
          status: update.status,
          group: update.group,
        });
      if (!after) {
        // The registration was read above, so a miss is the purge filter.
        throw sensitiveDataPurgedError();
      }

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

  /** The registration as it is now; other writes to it wait until this is done. */
  private async lockRegistration(id: string) {
    return models().Registration.where({ id }).forUpdate().first();
  }

  /** Assigns custom file slots; returns the assignments they replaced. */
  private async syncCustomFiles(
    registrationId: string,
    slots: Record<string, string | null>,
    sessionId: string,
  ): Promise<Record<string, string>> {
    const previous = await this.customFileSlots(registrationId);

    const invalidSlots = await this.fileService.syncFileSlots(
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
    registrationId: string,
  ): Promise<Record<string, string>> {
    const files = await models()
      .File.select('id', 'field')
      .where({ registrationId })
      .where((file) => file.field.like(`${CUSTOM_FILE_FIELD_PREFIX}%`))
      .all();

    return customFileSlots(files);
  }

  async getNamesByIds(
    eventId: string,
    ids: string[],
  ): Promise<Map<string, string>> {
    const rows = await models()
      .Registration.select('id', 'firstName', 'lastName')
      .where({ eventId })
      .where((registration) => registration.id.in(ids))
      .all();

    return new Map(
      rows.map(({ id, firstName, lastName }) => [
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
    const registration = await models()
      .Registration.where({ id: registrationId, eventId })
      .include('bed', (bed) => bed.include('room'))
      .include('files', (files) =>
        files
          .where({ uploadStatus: 'READY' })
          .orderBy((file) => file.createdAt.asc()),
      )
      .include('payments', (payments) =>
        payments.orderBy([
          (payment) => payment.paidOn.asc(),
          (payment) => payment.createdAt.asc(),
        ]),
      )
      .include('paymentRequests', (requests) =>
        requests.orderBy([
          (request) => request.requestedAt.asc(),
          (request) => request.id.asc(),
        ]),
      )
      .include('deliveries', (deliveries) =>
        deliveries.orderBy((delivery) => delivery.createdAt.asc()),
      )
      .include('choreAssignmentMembers', (members) =>
        members.include('choreAssignment', (duty) => duty.include('chore')),
      )
      .include('organizationPrivacyNotice')
      .include('eventPrivacyNotice')
      .include('platformPrivacyPolicy')
      .first();
    if (!registration) {
      return null;
    }

    const history = await this.audit.listForRegistration(
      eventId,
      registrationId,
    );

    const choreAssignmentMembers = registration.choreAssignmentMembers.flatMap(
      ({ choreAssignment, ...member }) =>
        choreAssignment ? [{ ...member, choreAssignment }] : [],
    );

    return {
      registration: { ...registration, choreAssignmentMembers },
      history: history.reverse(),
    };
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
    await ormTransaction(async () => {
      // So no payment or refund is recorded between the check and the deletion.
      found(await this.lockRegistration(registration.id));
      // Its payments stay as the accounting record (architecture/payments.md).
      await this.paymentService.settleForDeletion(registration, settlement);
      const deleted = found(
        await models()
          .Registration.where({ id: registration.id })
          .deleteFirst(),
      );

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
          models()
            .Registration.where({ id: registration.id })
            .updateAndCount(formFor(registration, registrationColumns)),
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
    return ormTransaction(async () => {
      const registration = await this.lockRegistration(registrationId);
      if (!registration) {
        return false;
      }

      const customData = withoutInternalValues(
        registration.customData,
        sensitiveFields,
      );
      const customFiles = await this.customFileSlots(registrationId);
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

      await models()
        .Registration.where({ id: registrationId })
        .updateAndCount({
          ...cleared?.data,
          ...(customData ? { customData } : {}),
        });
      await this.fileService.detachFiles('registrationId', registrationId, [
        ...(cleared?.removed ?? []),
        ...internalFiles,
      ]);

      return true;
    });
  }

  /** Whether any registration of the event holds a value or file for the field. */
  async holdsInternalValues(field: InternalFieldRow): Promise<boolean> {
    if (field.type === 'FILE') {
      const { files } = await internalFiles(field).aggregate((rows) => ({
        files: rows.count(),
      }));
      return files > 0;
    }

    const holder = await models()
      .Registration.select('id')
      .where({ eventId: field.eventId })
      .where(holdsKey(field.key))
      .first();
    return holder !== null;
  }

  /** The values the event's registrations hold for the field. */
  async internalValues({
    eventId,
    key,
  }: Pick<InternalFieldRow, 'eventId' | 'key'>): Promise<unknown[]> {
    const rows = await models()
      .Registration.select('customData')
      .where({ eventId })
      .where((registration) => registration.customData.isNotNull())
      .all();

    return rows
      .map(({ customData }) => customData?.[key])
      .filter((value) => value !== undefined);
  }

  /**
   * Removes the field's values, or detaches its files (the file cleanup
   * removes those), in every registration of the event. Returns how many held
   * one. No audit entry per registration.
   */
  async clearInternalField(field: InternalFieldRow): Promise<number> {
    if (field.type !== 'FILE') {
      const { key } = field;

      return models()
        .Registration.where({ eventId: field.eventId })
        .where(holdsKey(key))
        .updateAndCount((row, { fns }) => ({
          customData: fns.raw`${row.customData} - ${key}::text`.returns({
            codecId: 'typed/json@1',
            nullable: true,
          }),
        }));
    }

    return internalFiles(field).updateAndCount({
      registrationId: null,
      field: null,
    });
  }

  /** Detaches the uploads a changed response removed and attaches its new ones. */
  private async syncFormFiles(
    registrationId: string,
    files: FileChange,
    sessionId: string,
  ) {
    await this.fileService.detachFiles(
      'registrationId',
      registrationId,
      removedFiles(files),
    );
    await this.fileService.attachUploads(
      'registrationId',
      registrationId,
      files.next,
      sessionId,
    );
  }

  /** The event's registrations, read in batches by id. */
  private registrationBatchesOfEvent(eventId: string) {
    return batchesById(
      ({ after, limit }) =>
        models()
          .Registration.select('id', 'data', 'locale', 'group')
          .where({ eventId })
          .with((rows) => after && rows.where((row) => row.id.gt(after)))
          .orderBy((row) => row.id.asc())
          .limit(limit)
          .all(),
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
    return models().Registration.where({ eventId }).deleteAndCount();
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
async function assertNotPurged(eventId: string): Promise<void> {
  const open = await models()
    .Event.select('id')
    .where({ id: eventId, ...notRetentionPurged })
    .first();
  if (!open) {
    throw new ApiError(
      httpStatus.CONFLICT,
      'Registration data of this event was deleted; it takes no registrations.',
    );
  }
}

type InternalFieldRow = Pick<InternalField, 'eventId' | 'key' | 'type'>;

/** Whether a registration's custom data has a value under `key`. */
const holdsKey =
  (key: string): ModelFilter<'Registration'> =>
  (row, { fns }) =>
    fns.raw`jsonb_exists(${row.customData}, ${key})`.returns('pg/bool@1');

function internalFiles({ eventId, key }: InternalFieldRow) {
  return models()
    .File.where({ field: CUSTOM_FILE_FIELD_PREFIX + key })
    .where((file) => file.registration.some({ eventId }));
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
