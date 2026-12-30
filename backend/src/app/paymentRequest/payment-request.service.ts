import type { Registration } from '#app/registration/registration.types';
import { and } from '@prisma/orm-postgres/orm-client';
import httpStatus from 'http-status';
import { inject, injectable } from 'inversify';
import type {
  Event,
  PaymentCollection as PaymentCollectionRow,
  Payment,
  PaymentRefund,
  PaymentRequest,
} from '#generated/prisma/client';
import type { AppConfig } from '#config';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import { Config } from '#core/ioc/decorators';
import ApiError from '#core/router/ApiError';
import logger from '#core/logger';
import { eventContactFor } from '#app/event/event.util';
import { AuditService } from '#app/audit/audit.service';
import { paymentAuditEntry } from '#app/payment/payment.audit';
import { PaymentOptionResolver } from '#app/paymentRequest/payment-options';
import {
  paymentLinkToken,
  readPaymentLinkToken,
} from '#app/paymentRequest/payment-link';
import { loadMessageTemplate } from '#app/registration/messages/renderable-message';
import { PaymentRequestedMessage } from '#app/registration/messages/payment-requested.mail';
import { PaymentReminderMessage } from '#app/registration/messages/payment-reminder.mail';
import type { PaymentDueMessageData } from '#app/registration/messages/template.mail';
import {
  depositAmount,
  depositRequestAmount,
  dueDateFor,
  isRequestOverdue,
  nextReminderOn,
  paymentBalance,
  requestedOpen,
  transferReference,
} from '@inscriva/common/domain/payment';
import { generateWebUrl } from '#utils/url';
import { eventGroup } from '@inscriva/common/domain/event';
import {
  currentDateInTimeZone,
  dateInTimeZone,
  translate,
  zonedNaiveDateTime,
} from '@inscriva/common/utils';
import type {
  PaymentBalance,
  PaymentCollection,
  PaymentCollectionSettings,
  PaymentCollectionUpdateData,
  PaymentDeposit,
  PaymentOption,
  PaymentOptionKind,
  PaymentPage,
  PaymentRequestCreateData,
  PaymentRequestResult,
  PaymentRequestSkipReason,
} from '@inscriva/common/entities';

/** Local hours (from inclusive, until exclusive) automatic reminders go out in. */
const REMINDER_HOURS = { from: 9, until: 20 };

const DEFAULT_ROW = {
  autoRequests: false,
  methods: null,
  referenceText: null,
  dueRule: 'AFTER_REQUEST',
  dueDays: 14,
  dueDate: null,
  minDueDays: 7,
  autoRemindersSince: null,
  reminderAfterDays: 3,
  reminderIntervalDays: 7,
  maxReminders: 2,
} as const satisfies Omit<PaymentCollectionRow, 'eventId'>;

type CollectionRow = Omit<PaymentCollectionRow, 'eventId'>;

/** A registration with what asking it to pay needs. */
const requestRegistrations = () =>
  models()
    .Registration.include('payments', (payments) => payments.include('refunds'))
    .include('paymentRequests', (requests) =>
      requests.orderBy([
        (request) => request.requestedAt.asc(),
        (request) => request.id.asc(),
      ]),
    );

type RequestRegistration = Registration & {
  payments: (Payment & { refunds: PaymentRefund[] })[];
  paymentRequests: PaymentRequest[];
};

/** What a kind of payment mail needs from a group, read once per group. */
interface MailMeans {
  optionsFor: (group: string | null) => Promise<PaymentOption[]>;
  hasTemplate: (group: string | null) => Promise<boolean>;
}

/** The latest request of a registration, and what it still asks for. */
interface CurrentRequest {
  registration: RequestRegistration;
  request: PaymentRequest;
  balance: PaymentBalance;
  open: number;
}

interface RequestInput {
  settings: CollectionRow;
  means: MailMeans;
  /** Skips a registration that was asked before. */
  onlyFirst: boolean;
  dueOn?: string | undefined;
  deposit?: PaymentDeposit | undefined;
  createdByUserId: string | null;
}

interface StoredRequest {
  registration: RequestRegistration;
  balance: PaymentBalance;
  /** Minor units, for a deposit. */
  deposit: number | null;
  options: PaymentOption[];
  request: PaymentRequest;
  /** The request this one repeats, as it was before. */
  resent: PaymentRequest | null;
}

/** What keeps a payment mail from being sent. */
type MailBlock = Exclude<PaymentRequestSkipReason, 'FAILED' | 'ALREADY_ASKED'>;

const MAIL_BLOCKED: Record<MailBlock, string> = {
  NOT_ACCEPTED: 'The registration is not accepted.',
  NOTHING_OPEN: 'Nothing the request asked for is open.',
  NO_PAYMENT_OPTIONS: 'The group has no way to pay.',
  NO_EMAIL: 'The registration has no email address.',
  NO_TEMPLATE: 'The email template is missing or paused.',
};

function collectionSettings(
  row: CollectionRow,
  methods: PaymentOptionKind[],
): PaymentCollectionSettings {
  return {
    methods,
    referenceText: row.referenceText,
    autoRequests: row.autoRequests,
    dueRule: row.dueRule,
    dueDays: row.dueDays,
    dueDate: row.dueDate,
    minDueDays: row.minDueDays,
    autoReminders: row.autoRemindersSince !== null,
    reminderAfterDays: row.reminderAfterDays,
    reminderIntervalDays: row.reminderIntervalDays,
    maxReminders: row.maxReminders,
  };
}

/**
 * Asking accepted registrations to pay, and reminding those who haven't
 * (architecture/payment-requests.md). Nothing is sent unless a manager asks,
 * or switched the event's automation on.
 */
@injectable()
export class PaymentRequestService {
  constructor(
    @Config() private readonly config: AppConfig,
    @inject(AuditService) private readonly audit: AuditService,
    @inject(PaymentOptionResolver)
    private readonly options: PaymentOptionResolver,
  ) {}

  async getCollection(event: {
    id: string;
    countries: string[];
  }): Promise<PaymentCollection> {
    const { groups, methods } = await this.options.forEvent(event);

    return {
      settings: collectionSettings(await this.collectionRow(event.id), methods),
      groups,
    };
  }

  async updateSettings(eventId: string, data: PaymentCollectionUpdateData) {
    const current = await this.collectionRow(eventId);
    const { autoReminders, ...rest } = data;
    const next = { ...current, ...rest };
    if (next.dueRule === 'FIXED_DATE' && next.dueDate === null) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        'A fixed due date needs a date.',
      );
    }
    const columns = {
      ...rest,
      // The switch keeps when it was turned on: a backlog of overdue
      // requests is reminded from then, not all at once.
      ...(autoReminders === undefined
        ? {}
        : {
            autoRemindersSince: autoReminders
              ? (current.autoRemindersSince ?? new Date())
              : null,
          }),
    };

    await models().PaymentCollection.upsert({
      create: { eventId, ...columns },
      update: columns,
    });
  }

  /**
   * Asks each registration to pay what is open, or a deposit, and mails it
   * the "payment requested" template. A registration that can't be asked is
   * skipped with the reason, the rest are asked: one that fails must not hide
   * who was mailed already.
   */
  async requestPayment(
    event: Event,
    data: PaymentRequestCreateData,
    createdByUserId: string | null,
  ): Promise<PaymentRequestResult> {
    await this.assertMayCollect(event);
    const settings = await this.collectionRow(event.id);
    const registrations = await models()
      .Registration.select('id')
      .where({ eventId: event.id })
      .where((registration) => registration.id.in(data.registrationIds))
      .all();
    const means = this.mailMeans(event, PaymentRequestedMessage.trigger);
    const result: PaymentRequestResult = { requested: [], skipped: [] };
    // One more deposit for a single registration is meant; in bulk it is a
    // list that also holds those asked before.
    const bulkDeposit =
      data.deposit !== undefined && data.registrationIds.length > 1;

    for (const registration of registrations) {
      const reason = await this.requestOne(event, registration.id, {
        onlyFirst: bulkDeposit,
        settings,
        means,
        dueOn: data.dueOn,
        deposit: data.deposit,
        createdByUserId,
      }).catch((error: unknown): PaymentRequestSkipReason => {
        logger.error(
          { err: error },
          `Payment request failed for registration ${registration.id}`,
        );
        return 'FAILED';
      });
      if (reason) {
        result.skipped.push({ registrationId: registration.id, reason });
      } else {
        result.requested.push(registration.id);
      }
    }

    return result;
  }

  /**
   * After a registration was accepted: requests it, beside its confirmation,
   * when the event asks on acceptance. A courtesy like the confirmation, so a
   * failure is logged, never thrown.
   */
  async requestOnAcceptance(
    event: Event,
    registrationId: string,
  ): Promise<boolean> {
    try {
      const settings = await this.collectionRow(event.id);
      if (!settings.autoRequests || !(await this.mayMail(event))) {
        return false;
      }

      const reason = await this.requestOne(event, registrationId, {
        onlyFirst: true,
        settings,
        means: this.mailMeans(event, PaymentRequestedMessage.trigger),
        createdByUserId: null,
      });

      return reason === null;
    } catch (error) {
      logger.error(
        { err: error },
        `Payment request on acceptance failed for registration ${registrationId}`,
      );
      return false;
    }
  }

  /** Sends an overdue request's reminder now, by hand; it counts. */
  async sendReminder(event: Event, registrationId: string) {
    const { current, options } = await this.currentToMail(
      event,
      registrationId,
      PaymentReminderMessage.trigger,
    );
    // The mail says the payment is late.
    const today = currentDateInTimeZone(event.timezone);
    if (!isRequestOverdue(current.request, current.open, today)) {
      throw new ApiError(httpStatus.CONFLICT, 'The payment is not overdue.');
    }

    const sent = await this.remind(event, current, {
      options,
      settings: await this.collectionRow(event.id),
      now: new Date(),
    });
    if (!sent) {
      throw new ApiError(httpStatus.CONFLICT, 'A reminder is being sent.');
    }
  }

  /**
   * Mails the current request once more, as it stands now: for a corrected
   * address. Nothing new is asked for and the due date stays.
   */
  async resendRequest(event: Event, registrationId: string) {
    const { current, options } = await this.currentToMail(
      event,
      registrationId,
      PaymentRequestedMessage.trigger,
    );
    const { registration, request, balance, open } = current;

    if (request.amount === null) {
      // The mail names what is due by now.
      found(
        await models()
          .PaymentRequest.where({ id: request.id })
          .updateFirst({ askedTotal: balance.amountDue }),
      );
    }
    await PaymentRequestedMessage.enqueueForOrFail(event, plain(registration), {
      paymentDue: this.paymentDue(event, registration, {
        balance,
        request,
        open,
        options,
        settings: await this.collectionRow(event.id),
      }),
    });
    await this.recordMailed(
      paymentAuditEntry(
        { registrationId, eventId: event.id },
        'payment_requested',
        {
          amount: open,
          dueOn: request.dueOn,
          ...(request.amount === null ? {} : { deposit: true }),
        },
      ),
    );
  }

  /**
   * Moves the current request's due date: an agreed extension. The next
   * reminder moves with it; the count stays, so no reminder is added.
   */
  async changeDueDate(event: Event, registrationId: string, dueOn: string) {
    const { request } = await this.currentRequest(event, registrationId);

    await ormTransaction(async () => {
      found(
        await models()
          .PaymentRequest.where({ id: request.id })
          .updateFirst({ dueOn }),
      );
      await this.audit.record(
        paymentAuditEntry(
          { registrationId, eventId: event.id },
          'payment_due_changed',
          { from: request.dueOn, to: dueOn },
        ),
      );
    });
  }

  /**
   * What a payment link shows: where the registration's payment stands now,
   * whichever request the link was sent with. `null` for a link that leads
   * nowhere, or no longer does.
   */
  async getPaymentPage(token: string): Promise<PaymentPage | null> {
    const requestId = readPaymentLinkToken(
      token,
      this.config.totp.recoveryCodeSecret,
    );
    const request = requestId
      ? await models()
          .PaymentRequest.select('registrationId')
          .where({ id: requestId })
          .first()
      : null;
    const registration = request
      ? await requestRegistrations()
          .where({ id: request.registrationId })
          .include('event')
          .first()
      : null;
    const current = registration?.paymentRequests.at(-1);
    if (
      !registration ||
      !current ||
      !(await this.mayCollect(registration.event))
    ) {
      return null;
    }

    const { event } = registration;
    const contact = eventContactFor(event, registration);
    const balance = balanceOf(event, registration);
    const open = requestedOpen(registration.paymentRequests, balance);
    const status =
      registration.status !== 'ACCEPTED'
        ? 'CLOSED'
        : open > 0
          ? 'OPEN'
          : 'SETTLED';

    return {
      status,
      eventName: event.name,
      contactEmails: [contact.to].flat(),
      name: [registration.firstName, registration.lastName]
        .filter(Boolean)
        .join(' '),
      reference: transferReferenceOf(
        event,
        registration,
        await this.collectionRow(event.id),
      ),
      currency: balance.currency,
      amount: status === 'OPEN' ? open : 0,
      outstanding: status === 'CLOSED' ? 0 : balance.outstanding,
      dueOn: current.dueOn,
      options:
        status === 'OPEN'
          ? await this.options.forGroups(event)(contact.group)
          : [],
    };
  }

  /** The open request's payment link, to pass on another way than by mail. */
  async getPaymentLink(event: Event, registrationId: string): Promise<string> {
    await this.assertMayCollect(event);
    const { registration, request, open } = await this.currentRequest(
      event,
      registrationId,
    );
    if (open === 0 || registration.status !== 'ACCEPTED') {
      throw new ApiError(httpStatus.CONFLICT, 'No payment request is open.');
    }

    return this.payUrl(request);
  }

  /** The page a mail about this request links to. */
  private payUrl(request: Pick<PaymentRequest, 'id'>): string {
    return generateWebUrl('payment', {
      token: paymentLinkToken(request.id, this.config.totp.recoveryCodeSecret),
    });
  }

  /**
   * The payment block of the confirmations: what is open and how to pay.
   * `undefined` when nothing is owed, or it can't be told: the registration is
   * saved by then and its confirmation has to go out.
   */
  async paymentDueFor(
    event: Event,
    registration: Registration,
  ): Promise<PaymentDueMessageData | undefined> {
    try {
      return await this.readPaymentDue(event, registration);
    } catch (error) {
      logger.error(
        { err: error },
        `Payment details are missing in the confirmation of registration ${registration.id}`,
      );
      return undefined;
    }
  }

  private async readPaymentDue(
    event: Event,
    registration: Registration,
  ): Promise<PaymentDueMessageData | undefined> {
    const full = await requestRegistrations()
      .where({ id: registration.id })
      .first();
    if (!full) {
      return undefined;
    }
    const balance = balanceOf(event, full);
    if (balance.outstanding === 0) {
      return undefined;
    }
    // A met request, such as a paid deposit, asks for nothing any more: the
    // mail then shows what is open in total.
    const open = requestedOpen(full.paymentRequests, balance);
    const request = open > 0 ? full.paymentRequests.at(-1) : undefined;

    return this.paymentDue(event, full, {
      balance,
      request,
      open,
      options: await this.options.forGroups(event)(
        eventGroup(event, full.group),
      ),
      settings: await this.collectionRow(event.id),
    });
  }

  /** What a mail says about a payment; without a request, only what is owed. */
  private paymentDue(
    event: Event,
    registration: RequestRegistration,
    input: {
      balance: PaymentBalance;
      request: PaymentRequest | undefined;
      open: number;
      options: PaymentOption[];
      settings: CollectionRow;
      reminderNumber?: number;
    },
  ): PaymentDueMessageData {
    const { balance, request } = input;

    return {
      currency: balance.currency,
      outstanding: balance.outstanding,
      requested: request ? input.open : null,
      dueOn: request?.dueOn ?? null,
      reminderNumber: input.reminderNumber ?? null,
      options: input.options,
      payUrl: request ? this.payUrl(request) : null,
      reference: transferReferenceOf(event, registration, input.settings),
    };
  }

  /**
   * The hourly job: reminds overdue requests of events that switched
   * reminders on, within the local reminder hours. Each reminder is claimed
   * before it is queued, so overlapping runs never send twice.
   */
  async sendDueReminders(now = new Date()): Promise<number> {
    const collections = await models()
      .PaymentCollection.where((collection) =>
        and(
          collection.autoRemindersSince.isNotNull(),
          collection.event.some((event) =>
            and(
              event.archivedAt.isNull(),
              event.registrationDataPurgedAt.isNull(),
              event.organization.some({ verificationStatus: 'VERIFIED' }),
            ),
          ),
        ),
      )
      .include('event')
      .all();

    let sent = 0;
    for (const collection of collections) {
      try {
        sent += await this.remindEvent(collection.event, collection, now);
      } catch (error) {
        logger.error(
          { err: error },
          `Payment reminders failed for event ${collection.eventId}`,
        );
      }
    }

    return sent;
  }

  private async remindEvent(
    event: Event,
    collection: PaymentCollectionRow,
    now: Date,
  ): Promise<number> {
    const local = zonedNaiveDateTime(now, event.timezone);
    const today = local.slice(0, 10);
    const hour = Number(local.slice(11, 13));
    const endsOn = event.endAt.toISOString().slice(0, 10);
    if (
      hour < REMINDER_HOURS.from ||
      hour >= REMINDER_HOURS.until ||
      today > endsOn ||
      !collection.autoRemindersSince
    ) {
      return 0;
    }
    const since = dateInTimeZone(collection.autoRemindersSince, event.timezone);

    const registrations = await requestRegistrations()
      .where({ eventId: event.id, status: 'ACCEPTED' })
      .where((registration) => registration.paymentRequests.some())
      .all();
    const means = this.mailMeans(event, PaymentReminderMessage.trigger);

    let sent = 0;
    for (const registration of registrations) {
      const current = currentRequestOf(event, registration);
      if (
        !current ||
        current.open === 0 ||
        current.request.reminderCount >= collection.maxReminders
      ) {
        continue;
      }
      const { dueOn, remindedAt } = current.request;
      const due = nextReminderOn(
        {
          dueOn,
          remindedOn: remindedAt
            ? dateInTimeZone(remindedAt, event.timezone)
            : null,
        },
        collection,
        since,
      );
      if (due > today) {
        continue;
      }
      const mail = await this.paymentMail(
        event,
        registration,
        current.open,
        means,
      );
      if ('block' in mail) {
        continue;
      }

      try {
        const reminded = await this.remind(event, current, {
          options: mail.options,
          settings: collection,
          now,
        });
        if (reminded) {
          sent++;
        }
      } catch (error) {
        logger.error(
          { err: error },
          `Payment reminder failed for registration ${registration.id}`,
        );
      }
    }

    return sent;
  }

  private mailMeans(event: Event, trigger: string): MailMeans {
    const templates = new Map<string | null, Promise<boolean>>();

    return {
      optionsFor: this.options.forGroups(event),
      hasTemplate: (group) => {
        let found = templates.get(group);
        if (!found) {
          found = loadMessageTemplate(event, trigger, group).then(
            (template) => template !== null && !template.paused,
          );
          templates.set(group, found);
        }
        return found;
      },
    };
  }

  /** The ways to pay a payment mail would offer, or what keeps it from going. */
  private async paymentMail(
    event: Event,
    registration: RequestRegistration,
    open: number,
    means: MailMeans,
  ): Promise<{ options: PaymentOption[] } | { block: MailBlock }> {
    if (registration.status !== 'ACCEPTED') {
      return { block: 'NOT_ACCEPTED' };
    }
    if (open === 0) {
      return { block: 'NOTHING_OPEN' };
    }
    const group = eventGroup(event, registration.group);
    const options = await means.optionsFor(group);
    if (options.length === 0) {
      return { block: 'NO_PAYMENT_OPTIONS' };
    }
    if ((registration.emails ?? []).length === 0) {
      return { block: 'NO_EMAIL' };
    }
    if (!(await means.hasTemplate(group))) {
      return { block: 'NO_TEMPLATE' };
    }

    return { options };
  }

  private async requestOne(
    event: Event,
    registrationId: string,
    input: RequestInput,
  ): Promise<PaymentRequestSkipReason | null> {
    const stored = await this.storeRequest(event, registrationId, input);
    if ('block' in stored) {
      return stored.block;
    }
    const { registration, balance, deposit, options, request, resent } = stored;
    const { dueOn } = request;
    const requests = resent
      ? registration.paymentRequests
      : [...registration.paymentRequests, request];

    try {
      await PaymentRequestedMessage.enqueueForOrFail(
        event,
        plain(registration),
        {
          paymentDue: this.paymentDue(event, registration, {
            balance,
            request,
            open: requestedOpen(requests, balance),
            options,
            settings: input.settings,
          }),
        },
      );
    } catch (error) {
      // No mail, no request: the manager tries again.
      if (resent) {
        found(
          await models().PaymentRequest.where({ id: resent.id }).updateFirst({
            dueOn: resent.dueOn,
            askedTotal: resent.askedTotal,
          }),
        );
      } else {
        found(
          await models().PaymentRequest.where({ id: request.id }).deleteFirst(),
        );
      }
      throw error;
    }
    await this.recordMailed(
      paymentAuditEntry(
        { registrationId: registration.id, eventId: event.id },
        'payment_requested',
        {
          amount: deposit ?? balance.outstanding,
          dueOn,
          ...(deposit === null ? {} : { deposit: true }),
        },
      ),
    );

    return null;
  }

  /**
   * Stores the request, or renews the one it repeats (`resent`, as it was).
   * Under the registration's lock and on what is stored by then: a second
   * request, or a payment recorded during a long bulk run, is taken into
   * account, so no two mails ask for the same money twice.
   */
  private async storeRequest(
    event: Event,
    registrationId: string,
    input: RequestInput,
  ): Promise<StoredRequest | { block: PaymentRequestSkipReason }> {
    return ormTransaction(async () => {
      await models()
        .Registration.select('id')
        .where({ id: registrationId })
        .forUpdate()
        .first();
      const registration = found(
        await requestRegistrations().where({ id: registrationId }).first(),
      );
      const current = registration.paymentRequests.at(-1);
      if (input.onlyFirst && current) {
        return { block: 'ALREADY_ASKED' };
      }
      const balance = balanceOf(event, registration);
      const deposit = input.deposit
        ? depositAmount(input.deposit, balance)
        : null;
      const mail = await this.paymentMail(
        event,
        registration,
        deposit ?? balance.outstanding,
        input.means,
      );
      if ('block' in mail) {
        return mail;
      }
      const amount =
        deposit === null
          ? null
          : depositRequestAmount(
              deposit,
              registration.paymentRequests,
              balance.amountPaid,
            );
      const dueOn =
        input.dueOn ??
        dueDateFor(
          input.settings,
          currentDateInTimeZone(event.timezone),
          event.startAt.toISOString().slice(0, 10),
        );
      const askedTotal = amount === null ? balance.amountDue : null;
      // Asking for everything again re-sends the current full request, unless
      // it was met: then more is due than it asked for.
      const resent =
        amount === null &&
        current?.amount === null &&
        requestedOpen(registration.paymentRequests, balance) > 0
          ? current
          : null;
      const request = resent
        ? found(
            await models()
              .PaymentRequest.where({ id: resent.id })
              .updateFirst({ dueOn, askedTotal }),
          )
        : await models().PaymentRequest.create({
            registrationId,
            amount,
            askedTotal,
            dueOn,
            createdByUserId: input.createdByUserId,
          });

      return {
        registration,
        balance,
        deposit,
        options: mail.options,
        request,
        resent,
      };
    });
  }

  /**
   * Claims, mails and records a reminder; `false` when another run claimed it.
   * A reminder whose mail could not be queued doesn't count.
   */
  private async remind(
    event: Event,
    { registration, request, balance, open }: CurrentRequest,
    input: { options: PaymentOption[]; settings: CollectionRow; now: Date },
  ): Promise<boolean> {
    const claimed = await this.claimReminder(
      request,
      balance.amountDue,
      input.now,
    );
    if (!claimed) {
      return false;
    }
    try {
      await PaymentReminderMessage.enqueueForOrFail(
        event,
        plain(registration),
        {
          paymentDue: this.paymentDue(event, registration, {
            balance,
            request,
            open,
            options: input.options,
            settings: input.settings,
            reminderNumber: claimed.reminderCount,
          }),
        },
      );
    } catch (error) {
      await this.releaseReminder(claimed, request);
      throw error;
    }
    await this.recordMailed(
      paymentAuditEntry(
        { registrationId: registration.id, eventId: event.id },
        'payment_reminded',
        { reminder: claimed.reminderCount, outstanding: open },
      ),
    );

    return true;
  }

  /**
   * Audits a mail that is on its way. Failing would call it unsent and have it
   * sent again, so an error is only logged.
   */
  private async recordMailed(entry: Parameters<AuditService['record']>[0]) {
    try {
      await this.audit.record(entry);
    } catch (error) {
      logger.error({ err: error }, 'Auditing a payment mail failed');
    }
  }

  /** Counts the reminder unless another run did; the updated row or `null`. */
  private async claimReminder(
    request: PaymentRequest,
    amountDue: number | null,
    now: Date,
  ) {
    const count = await models()
      .PaymentRequest.where({
        id: request.id,
        reminderCount: request.reminderCount,
      })
      .updateAndCount((row, { fns }) => ({
        reminderCount: fns.raw`${row.reminderCount} + 1`.returns('pg/int2@1'),
        remindedAt: now,
        // The mail names what is due by now.
        ...(request.amount === null ? { askedTotal: amountDue } : {}),
      }));
    if (count === 0) {
      return null;
    }

    return models().PaymentRequest.where({ id: request.id }).first();
  }

  /** Gives a claimed reminder back when its mail could not be queued. */
  private async releaseReminder(
    claimed: PaymentRequest,
    before: PaymentRequest,
  ) {
    await models()
      .PaymentRequest.where({
        id: claimed.id,
        reminderCount: claimed.reminderCount,
      })
      .updateAndCount({
        reminderCount: before.reminderCount,
        remindedAt: before.remindedAt,
        askedTotal: before.askedTotal,
      });
  }

  /** The registration's current request; refused before the first. */
  private async currentRequest(
    event: Event,
    registrationId: string,
  ): Promise<CurrentRequest> {
    const registration = await requestRegistrations()
      .where({ id: registrationId, eventId: event.id })
      .first();
    if (!registration) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Registration not found');
    }
    const current = currentRequestOf(event, registration);
    if (!current) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'The registration was not asked to pay yet.',
      );
    }

    return current;
  }

  /** The current request and its ways to pay; refused when no mail may go. */
  private async currentToMail(
    event: Event,
    registrationId: string,
    trigger: string,
  ) {
    await this.assertMayCollect(event);
    const current = await this.currentRequest(event, registrationId);
    const mail = await this.paymentMail(
      event,
      current.registration,
      current.open,
      this.mailMeans(event, trigger),
    );
    if ('block' in mail) {
      throw new ApiError(httpStatus.CONFLICT, MAIL_BLOCKED[mail.block]);
    }

    return { current, options: mail.options };
  }

  /** Whether anything is mailed unasked: not once the event is archived. */
  private async mayMail(event: Event): Promise<boolean> {
    return !event.archivedAt && (await this.mayCollect(event));
  }

  /**
   * Outward-facing, so gated like registrations. An archived event still
   * collects: archiving only tidies it away.
   */
  private async mayCollect(event: Event): Promise<boolean> {
    if (event.registrationDataPurgedAt) {
      return false;
    }
    const organization = await models()
      .Organization.select('verificationStatus')
      .where({ id: event.organizationId })
      .first();

    return organization?.verificationStatus === 'VERIFIED';
  }

  private async assertMayCollect(event: Event): Promise<void> {
    if (!(await this.mayCollect(event))) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'The organization is not verified, or the registration data was deleted.',
      );
    }
  }

  private async collectionRow(eventId: string): Promise<CollectionRow> {
    const row = await models().PaymentCollection.where({ eventId }).first();

    return row ?? DEFAULT_ROW;
  }
}

function balanceOf(event: Event, registration: RequestRegistration) {
  return paymentBalance(
    registration,
    registration.currency ?? event.currency,
    registration.payments,
  );
}

function currentRequestOf(
  event: Event,
  registration: RequestRegistration,
): CurrentRequest | null {
  const request = registration.paymentRequests.at(-1);
  if (!request) {
    return null;
  }
  const balance = balanceOf(event, registration);

  return {
    registration,
    request,
    balance,
    open: requestedOpen(registration.paymentRequests, balance),
  };
}

/** What the registration's transfer quotes, in its language. */
function transferReferenceOf(
  event: Event,
  registration: Pick<Registration, 'paymentReference' | 'locale'>,
  { referenceText }: Pick<CollectionRow, 'referenceText'>,
): string {
  return transferReference(
    registration.paymentReference,
    referenceText ?? translate(event.name, registration.locale),
  );
}

/** The registration row alone: what a queued mail carries. */
function plain(registration: RequestRegistration): Registration {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { payments, paymentRequests, ...row } = registration;

  return row;
}
