import { participantsOnly } from '#app/registration/registration.capacity';
import ApiError from '#core/router/ApiError';
import httpStatus from 'http-status';
import { and, or } from '@prisma/orm-postgres/orm-client';
import type {
  Event,
  EventSetting,
  File,
  MessageTemplate,
  Organization,
  TableTemplate,
} from '#core/database/models';
import type { InternalFieldSeed } from '#app/internalField/internal-field.service';
import type { FinanceCategorySeed } from '#app/financeCategory/finance-category.service';
import { ulid } from '#utils/ulid';
import { found } from '#core/database/found';
import { isPast } from '#core/database/cursor';
import { sortable } from '#core/database/expressions';
import { containing } from '#core/database/like';
import {
  type Condition,
  type ModelFilter,
  type ModelRow,
  models,
  ormTransaction,
} from '#core/database/orm.client';
import { inject, injectable } from 'inversify';
import { FileService } from '#app/file/file.service.js';
import { AuditService } from '#app/audit/audit.service';
import { eventAuditPolicy } from '#app/event/event.audit';
import { freeReferenceCode } from '#app/finance/finance.sequence';
import {
  defaultFinanceFunds,
  type FinanceFundSeed,
} from '#app/financeFund/finance-fund.defaults';
import {
  calculateFreePlaces,
  eventRegistrationStatus,
} from '#app/event/event.util';
import type { EventWithRelations } from '#app/event/event.types';
import { isRetentionPurged } from '@inscriva/common/privacy';
import { EVENT_LOGO_SLOT, EVENT_BANNER_SLOT } from '@inscriva/common/form';
import { endAdminAccessTo } from '#core/permission/admin-access';

type MessageTemplateSeed = Pick<
  MessageTemplate,
  'trigger' | 'subject' | 'body'
> &
  Partial<
    Pick<MessageTemplate, 'group' | 'priority' | 'replyTo' | 'paused'>
  > & { attachments?: File[] };

// The child records a new event starts with, cloned or from a preset.
interface EventSeed {
  tableTemplates?: Pick<TableTemplate, 'data'>[];
  internalFields?: InternalFieldSeed[];
  messageTemplates?: MessageTemplateSeed[];
  files?: File[];
  settings?: Pick<EventSetting, 'key' | 'data'>[];
  financeCategories?: FinanceCategorySeed;
  /** The reference's number prefixes; the counters always start fresh. */
  financePrefixes?: {
    payoutNumberPrefix: string;
    incomeNumberPrefix: string;
    transferNumberPrefix: string;
  };
  /** The reference's funds; one default fund when left out. */
  financeFunds?: FinanceFundSeed;
}

// The event's own fields, as plain values. Relations, generated columns and the
// query shape are the service's business — a caller never writes Prisma input.
// The purge timestamps sit with the timestamps rather than the payload: only
// the retention workflow writes them, never an author. A new event is never
// archived.
type EventCreateData = Omit<
  Event,
  | 'id'
  | 'createdAt'
  | 'updatedAt'
  | 'sensitiveDataPurgedAt'
  | 'sensitiveDataClearedAt'
  | 'registrationDataPurgedAt'
  | 'archivedAt'
>;
export interface EventCreateInput {
  event: EventCreateData;
  /** The creating user, who becomes the event's director. */
  userId: string;
  seed?: EventSeed;
}

// Ownership moves through `moveEventToOrganization`, never a field update.
export type EventUpdateData = Partial<
  Omit<EventCreateData, 'organizationId'>
> & {
  archived?: boolean | undefined;
};

type EventRegistrationStatusFilter = 'open' | 'upcoming' | 'closed';

// A shorter name filter would match, and read, a large share of all events.
const MIN_NAME_FILTER_LENGTH = 2;
// The form editor autosaves; edits closer together than this form one entry.
const AUDIT_COALESCE_MS = 5 * 60 * 1000;

interface EventQueryArgs {
  listed?: boolean | undefined;
  name?: string | undefined;
  age?: number | undefined;
  startAt?: Date | string | undefined;
  endAt?: Date | string | undefined;
  country?: string | string[] | undefined;
  status?: EventRegistrationStatusFilter | undefined;
  managerUserId?: string | undefined;
  organizationId?: string | undefined;
}

interface EventQueryOptions {
  limit?: number;
  cursor?: string;
  sortBy?: EventSortColumn;
  sortType?: 'asc' | 'desc';
}

type EventSortColumn =
  'startAt' | 'endAt' | 'minAge' | 'maxAge' | 'listed' | 'createdAt';

/** With what `EventResource` and registration validation need. */
const events = () =>
  models()
    .Event.include('registrations', (registrations) =>
      registrations.select('group').where(participantsOnly),
    )
    .include('organization')
    // The slot files: the logo and banner, and the documents a form links to,
    // which are part of its version.
    .include('files', (files) =>
      files
        .where((file) => file.field.isNotNull())
        .orderBy((file) => file.createdAt.desc()),
    );

@injectable()
export class EventService {
  constructor(
    @inject(FileService) private readonly fileService: FileService,
    @inject(AuditService) private readonly audit: AuditService,
  ) {}

  /**
   * Locks the event row until the caller's transaction ends and reads it
   * afresh. Edits and data deletion take it first, so each sees the other's
   * write before deciding on the registration status.
   */
  async lockForUpdate(id: string): Promise<Event> {
    return found(await models().Event.where({ id }).forUpdate().first());
  }

  async getEventById(id: string) {
    const event = await events().where({ id }).first();

    return event && loadedEvent(event);
  }

  /**
   * Live organization-verification check by id, for callers that must
   * re-query the database rather than trust a model bound earlier on a
   * long-lived request (e.g. a realtime subscriber's heartbeat refresh) —
   * unlike `eventOrganizationVerified`, which reads the cached
   * `req.modelOrFail('event')`.
   */
  async isOrganizationVerified(eventId: string): Promise<boolean> {
    const event = await models()
      .Event.select('id')
      .where({ id: eventId })
      .where((row) => row.organization.some({ verificationStatus: 'VERIFIED' }))
      .first();

    return event !== null;
  }

  /** The public directory's events that still accept, or will accept, registrations. */
  async getSitemapEvents() {
    const now = new Date();

    return models()
      .Event.select('id', 'updatedAt')
      .where(inPublicDirectory)
      .where((event) => event.endAt.gte(now))
      .where((event, { fns }) =>
        fns.or(
          hasStatus('open', now)(event),
          hasStatus('upcoming', now)(event),
        ),
      )
      .orderBy((event) => event.startAt.asc())
      .all();
  }

  async getEventsByUserId(userId: string) {
    const managed = await events()
      .where((event) => event.eventManager.some({ userId }))
      .orderBy((event) => event.id.asc())
      .all();

    return managed.map(loadedEvent);
  }

  async queryEvents(
    filter: EventQueryArgs = {},
    { limit = 25, cursor, ...sort }: EventQueryOptions = {},
  ) {
    const { sortBy = 'startAt', sortType = 'desc' } = sort;
    const matching = matchesFilter(filter);
    const after = cursor
      ? await models().Event.where({ id: cursor }).first()
      : undefined;

    // Over-fetch by one to detect whether a further page exists. The `id`
    // tiebreaker keeps the cursor stable when the sort column has duplicates.
    const items =
      after === null
        ? []
        : await events()
            .where(matching)
            .with(
              (rows) =>
                after &&
                rows.where((event, { fns }) =>
                  isPast(
                    fns.raw,
                    { value: event[sortBy], id: event.id },
                    { value: after[sortBy], id: after.id },
                    sortType,
                  ),
                ),
            )
            .orderBy([
              (event, { fns }) => sortable(fns.raw, event[sortBy])[sortType](),
              (event) => event.id[sortType](),
            ])
            .limit(limit + 1)
            .all();

    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;
    const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;
    // Only pay for the count on the first (uncursored) request.
    const total = cursor ? undefined : await this.count(matching);

    return { events: page.map(loadedEvent), nextCursor, limit, total };
  }

  async getOverviewCounts() {
    const now = new Date();
    const [total, open, upcoming, closed] = await Promise.all([
      this.count(),
      this.count(hasStatus('open', now)),
      this.count(hasStatus('upcoming', now)),
      this.count(hasStatus('closed', now)),
    ]);

    return { total, open, upcoming, closed };
  }

  private async count(filter?: EventFilter): Promise<number> {
    const { count } = await models()
      .Event.with((rows) => filter && rows.where(filter))
      .aggregate((rows) => ({ count: rows.count() }));

    return count;
  }

  /** A reference event's number prefixes, for an event cloned from it. */
  async getFinancePrefixes(eventId: string) {
    const finance = await models()
      .EventFinance.select(
        'payoutNumberPrefix',
        'incomeNumberPrefix',
        'transferNumberPrefix',
      )
      .where({ eventId })
      .first();

    return finance ?? undefined;
  }

  async createEvent({ event: data, userId, seed = {} }: EventCreateInput) {
    const {
      tableTemplates = [],
      internalFields = [],
      messageTemplates = [],
      files = [],
      settings = [],
      financeCategories = [],
      financePrefixes,
      financeFunds = defaultFinanceFunds(data.countries),
    } = seed;
    const fileIds = files.map((file) => file.id);
    const fileIdMap = new Map<string, string>();
    const form = this.replaceFormFileUrls(data.form, fileIds, fileIdMap);

    const event = await ormTransaction(async () => {
      const { id: eventId } = await models().Event.create({ ...data, form });

      await models().EventManager.create({ eventId, userId, role: 'DIRECTOR' });
      if (tableTemplates.length > 0) {
        await models().TableTemplate.createAndCount(
          tableTemplates.map((template) => ({ data: template.data, eventId })),
        );
      }
      if (internalFields.length > 0) {
        await models().InternalField.createAndCount(
          internalFields.map((field) => ({
            // Ids in order, as the fields are listed in it.
            id: ulid(),
            eventId,
            key: field.key,
            label: field.label,
            type: field.type,
            options: field.options,
            privacyCategory: field.privacyCategory,
            archivedAt: field.archivedAt,
          })),
        );
      }
      for (const template of messageTemplates) {
        const { id } = await models().MessageTemplate.create({
          eventId,
          trigger: template.trigger,
          group: template.group,
          subject: template.subject,
          body: template.body,
          priority: template.priority,
          replyTo: template.replyTo,
          paused: template.paused,
        });
        await this.fileService.copyFilesTo(
          'messageTemplateId',
          id,
          template.attachments ?? [],
        );
      }
      if (files.length > 0) {
        await models().File.createAndCount(
          files.map((file) => ({
            ...file,
            // The id the form names it by, if it does.
            id: fileIdMap.get(file.id),
            eventId,
            createdAt: undefined,
          })),
        );
      }
      if (settings.length > 0) {
        await models().EventSetting.createAndCount(
          settings.map(({ key, data: value }) => ({
            key,
            data: value,
            eventId,
          })),
        );
      }
      if (financeCategories.length > 0) {
        // The ids are new ones, generated up front so a category can name its
        // group's new id in this same insert.
        await models().FinanceCategory.createAndCount(
          financeCategories.map((category) => ({ ...category, eventId })),
        );
      }
      await models().EventFinance.create({
        eventId,
        referenceCode: await freeReferenceCode(),
        ...financePrefixes,
      });
      if (financeFunds.funds.length > 0) {
        await models().FinanceFund.createAndCount(
          financeFunds.funds.map((fund) => ({ ...fund, eventId })),
        );
      }
      // Last: fee defaults reference the funds.
      if (financeFunds.feeFunds.length > 0) {
        await models().FinanceFeeFund.createAndCount(
          financeFunds.feeFunds.map((entry) => ({ ...entry, eventId })),
        );
      }

      const created = found(await events().where({ id: eventId }).first());
      await this.audit.created(eventAuditPolicy, created);

      return created;
    });

    return loadedEvent(event);
  }

  private replaceFormFileUrls(
    form: Record<string, unknown>,
    fileIds: readonly string[],
    fileIdMap: Map<string, string>,
  ): Record<string, unknown> {
    let formStr = JSON.stringify(form);

    for (const fileId of new Set(fileIds)) {
      if (!formStr.includes(fileId)) {
        continue;
      }

      const replacementId = fileIdMap.get(fileId) ?? ulid();

      fileIdMap.set(fileId, replacementId);
      formStr = formStr.replaceAll(fileId, replacementId);
    }

    return JSON.parse(formStr) as Record<string, unknown>;
  }

  async moveEventToOrganization(eventId: string, organizationId: string) {
    return ormTransaction(async () => {
      const before = found(await models().Event.where({ id: eventId }).first());

      const updatedEvent = found(
        await events().where({ id: eventId }).updateFirst({ organizationId }),
      );

      await this.audit.updated(eventAuditPolicy, before, updatedEvent);

      return loadedEvent(updatedEvent);
    });
  }

  async updateEvent(event: Event, data: EventUpdateData) {
    return ormTransaction(async () => {
      const before = await this.lockForUpdate(event.id);

      assertRegistrationStaysClosed(before, data);

      const { archived, ...fields } = data;
      // Re-archiving keeps the original timestamp.
      const archivedAt =
        archived === undefined
          ? undefined
          : archived
            ? (before.archivedAt ?? new Date())
            : null;

      const updatedEvent = found(
        await events()
          .where({ id: event.id })
          .updateFirst({ ...fields, archivedAt }),
      );

      await this.audit.updated(eventAuditPolicy, before, updatedEvent, {
        coalesceWithinMs: AUDIT_COALESCE_MS,
      });

      return loadedEvent(updatedEvent);
    });
  }

  async deleteEventById(id: string) {
    await ormTransaction(
      async () => {
        // The finance row, before the event: registrations and finance records
        // need both, and most take this one first. Locking the event first
        // would deadlock with them. Holding it also keeps new ones out.
        await models()
          .EventFinance.select('eventId')
          .where({ eventId: id })
          .forUpdate()
          .first();

        // Funds go with the event, but refuse to while records name them; the
        // cascades run in no order to rely on, so those records go first.
        const where = { eventId: id };
        await models().FinanceFeeFund.where(where).deleteAndCount();
        await models().FundTransfer.where(where).deleteAndCount();
        await models().Payment.where(where).deleteAndCount();
        await models().Payout.where(where).deleteAndCount();
        await models().Income.where(where).deleteAndCount();
        await models().Expense.where(where).deleteAndCount();
        // The FK nulls `eventId` on the event's audit rows; retention purges them later.
        found(await models().Event.where({ id }).deleteFirst());
        await endAdminAccessTo('event', id);

        await this.audit.record({
          action: 'deleted',
          entityType: eventAuditPolicy.entityType,
          entityId: id,
        });
      },
      { retryOnConflict: true },
    );
  }
}

type EventRow = ModelRow<'Event'>;
type EventFilter = ModelFilter<'Event'>;

/** Only events run by a vetted organization, whatever their own flag. */
function inPublicDirectory(event: EventRow): Condition {
  return and(
    event.listed.eq(true),
    event.organization.some({ verificationStatus: 'VERIFIED' }),
  );
}

/**
 * The registration status as conditions on the registration window, mirroring
 * `eventRegistrationStatus`. Without a window, `startAt` (local digits) is
 * compared as UTC — off by the event's offset around its start, which is fine
 * for a filter.
 */
function hasStatus(status: EventRegistrationStatusFilter, now: Date) {
  return ({
    startAt,
    registrationOpensAt: opensAt,
    registrationClosesAt: closesAt,
  }: EventRow): Condition => {
    const noWindow = and(opensAt.isNull(), closesAt.isNull());

    switch (status) {
      case 'upcoming':
        return or(
          and(noWindow, startAt.gt(now)),
          // Check for invariant where close is before open
          and(opensAt.gt(now), or(closesAt.isNull(), closesAt.gt(now))),
        );
      case 'closed':
        return or(and(noWindow, startAt.lte(now)), closesAt.lte(now));
      case 'open':
        return and(
          or(opensAt.isNotNull(), closesAt.isNotNull()),
          or(opensAt.isNull(), opensAt.lte(now)),
          or(closesAt.isNull(), closesAt.gt(now)),
        );
    }
  };
}

function matchesFilter(filter: EventQueryArgs): EventFilter {
  const now = new Date();
  const { age, startAt, endAt, listed, status, organizationId } = filter;
  const { managerUserId: userId } = filter;
  const name = filter.name?.trim() ?? '';
  const countries = [filter.country ?? []].flat();

  return (event, { fns }) => {
    const conditions: Condition[] = [];

    if (organizationId !== undefined) {
      conditions.push(event.organizationId.eq(organizationId));
    }
    if (age !== undefined) {
      conditions.push(event.minAge.lte(age), event.maxAge.gte(age));
    }
    if (startAt !== undefined) {
      conditions.push(event.startAt.gte(new Date(startAt)));
    }
    if (endAt !== undefined) {
      conditions.push(event.endAt.lte(new Date(endAt)));
    }
    if (listed !== undefined) {
      conditions.push(
        listed ? inPublicDirectory(event) : event.listed.eq(false),
      );
    }
    if (status) {
      conditions.push(hasStatus(status, now)(event));
    }
    if (userId) {
      // Events the user currently manages, ignoring expired assignments.
      conditions.push(
        event.eventManager.some((manager) =>
          and(
            manager.userId.eq(userId),
            or(manager.expiresAt.isNull(), manager.expiresAt.gt(now)),
          ),
        ),
      );
    }
    if (countries.length > 0) {
      // A JSON array: each code on its own, matching an event with any of them.
      conditions.push(
        fns.or(
          ...countries.map((code) =>
            fns.raw`jsonb_exists(${event.countries}, ${code})`.returns(
              'pg/bool@1',
            ),
          ),
        ),
      );
    }
    if (name.length >= MIN_NAME_FILTER_LENGTH) {
      const pattern = containing(name);
      // In any locale. A name is a plain JSON string or a locale map;
      // jsonb_each_text rejects scalars, and only CASE guarantees it is not
      // reached for them.
      conditions.push(
        fns.raw`CASE jsonb_typeof(${event.name})
          WHEN 'object' THEN EXISTS (
            SELECT 1
            FROM jsonb_each_text(${event.name}) AS translation
            WHERE translation.value ILIKE ${pattern}
          )
          WHEN 'string' THEN ${event.name} #>> '{}' ILIKE ${pattern}
          ELSE FALSE
        END`.returns('pg/bool@1'),
      );
    }

    return fns.and(...conditions);
  };
}

const publicReady = (files: File[], slot: string) =>
  files.some(
    (file) =>
      file.field === slot &&
      file.uploadStatus === 'READY' &&
      file.accessLevel === 'public',
  );

type LoadedEventRow = Event & {
  registrations: { group: string | null }[];
  organization: Organization;
  files: File[];
};

/**
 * The event as `EventResource` takes it: with its free places, and its reserved
 * slots collapsed to whether each has a ready, public file, as the resource
 * addresses them by slot, not by id.
 */
function loadedEvent({
  files,
  organization: { id, name, verificationStatus },
  ...event
}: LoadedEventRow): EventWithRelations {
  return {
    ...event,
    ...calculateFreePlaces(event.maxParticipants, event.registrations),
    organization: { id, name, verificationStatus },
    hasLogo: publicReady(files, EVENT_LOGO_SLOT),
    hasBanner: publicReady(files, EVENT_BANNER_SLOT),
    slotFiles: files,
  };
}

/**
 * After registration data was deleted the event never takes registrations
 * again (architecture/privacy.md, 8), so no edit — of the window or, without one, of
 * the start — may reopen it. Closing it further stays allowed.
 */
function assertRegistrationStaysClosed(
  before: Event,
  data: EventUpdateData,
): void {
  if (!isRetentionPurged(before)) {
    return;
  }

  // The controller passes every field, so an absent one arrives as undefined
  // at runtime, whatever the type says; spread as is, it would erase the
  // stored value and misjudge the status.
  const changes = Object.fromEntries(
    Object.entries(data as Record<string, unknown>).filter(
      ([, value]) => value !== undefined,
    ),
  );
  if (eventRegistrationStatus({ ...before, ...changes }) !== 'closed') {
    throw new ApiError(
      httpStatus.CONFLICT,
      'Registration data of this event was deleted; its registration stays closed.',
    );
  }
}
