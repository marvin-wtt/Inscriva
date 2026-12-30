import type { Event, InternalField } from '#generated/prisma/client.js';
import type { Registration } from '#app/registration/registration.types';
import type {
  PaymentOption,
  RegistrationMessageContext,
} from '@inscriva/common/entities';
import {
  countryName,
  formatMoney,
  fromMinorUnits,
  translate,
} from '@inscriva/common/utils';
import { eventContactFor, translateEventContext } from '#app/event/event.util';
import type {
  Address,
  AddressLike,
  BuiltMail,
  Content,
  MailAttachment,
  MailPriority,
} from '#core/mail/mail.types';
import { generateWebUrl } from '#utils/url';
import { ulid } from '#utils/ulid';
import { describeError } from '#utils/errors';
import logger from '#core/logger';
import { MessageDeliveryService } from '#app/messageDelivery/message-delivery.service';
import { processBounceResults } from '#app/messageDelivery/message-bounce-notifier';
import type { SendMailResult } from '#core/mail/mailer.types';
import { FileService } from '#app/file/file.service';
import { addressLikeToString } from '#core/mail/mail.utils';
import { resolve } from '#core/ioc/container';
import ApiError from '#core/router/ApiError';
import httpStatus from 'http-status';
import type { RegistrationChange } from '../registration.changes.js';
import { insertChangesBlock, redactChangeValues } from './changes.markup.js';
import {
  insertInstructionsBlock,
  renderInstructionsHtml,
  renderInstructionsText,
} from './payment-instructions.markup.js';
import { renderTemplate, TemplateError } from '#core/mail/templating';
import { renderEmailLinks } from '#core/mail/links';
import { RegistrationMessage } from './base.mail.js';
import { RegistrationForm } from '../registration.form.js';
import {
  printedInternalValues,
  type PrintedInternalValues,
} from './internal-values.js';
import { InternalFieldDefinitions } from '#app/internalField/internal-field.definitions';
import type { RenderableMessage } from './renderable-message.js';
import type {
  RegistrationMessageProps,
  LocalContext,
} from '#views/emails/types';
import { htmlToPreviewText } from '#core/mail/emailPreview';
import { htmlToText } from 'html-to-text';

const NUMERIC_DATE: Intl.DateTimeFormatOptions = {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
};

const NUMERIC_DATE_TIME: Intl.DateTimeFormatOptions = {
  ...NUMERIC_DATE,
  hour: '2-digit',
  minute: '2-digit',
};

/**
 * Event dates and birth dates are UTC carriers of the digits the organizer or
 * participant entered (see `@inscriva/common/utils`), so they format
 * in UTC. A real instant, like `createdAt`, formats in the event's timezone.
 * Queued payloads went through JSON, so their dates arrive as ISO strings.
 */
function formatDate(
  date: Date | string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
  timeZone = 'UTC',
): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(
    new Date(date),
  );
}

/** A recorded payment, with what was still open right after it. */
interface PaymentMessageData {
  /** Minor units, like `outstanding`. */
  amount: number;
  currency: string;
  paidOn: string;
  outstanding: number;
}

/**
 * What is asked of the registration and how to pay: for the request and
 * reminder triggers and the confirmations. Minor units.
 */
export interface PaymentDueMessageData {
  currency: string;
  /** Still open in total. */
  outstanding: number;
  /** What the request still asks for; `null` without a request. */
  requested: number | null;
  /** `YYYY-MM-DD`; `null` without a request. */
  dueOn: string | null;
  /** 1, 2, … on a reminder. */
  reminderNumber: number | null;
  /** Empty when the group's fund offers no way to pay. */
  options: PaymentOption[];
  /**
   * The request's payment page; `null` without a request, absent on jobs
   * queued before it.
   */
  payUrl?: string | null;
  /** What a transfer quotes; absent on jobs queued before it. */
  reference?: string;
}

/** What only some triggers render: the "updated" and "payment" tokens. */
export type RegistrationMessageExtras = Pick<
  RegistrationTemplatePayload,
  'changes' | 'payment' | 'paymentDue'
>;

export interface RegistrationTemplatePayload {
  registration: Registration;
  event: Event;
  message: RenderableMessage;
  email: string;
  changes?: RegistrationChange[];
  payment?: PaymentMessageData;
  // The event's internal fields; absent on jobs queued before them, which then
  // print none.
  internalFields?: InternalField[];
  paymentDue?: PaymentDueMessageData;
  // Groups this send's per-address deliveries; absent on jobs queued before it.
  batchId?: string;
}

interface MailAnswers {
  data: Record<string, unknown>;
  role: unknown;
  stored: Record<string, unknown>;
}

export class RegistrationTemplateMessage extends RegistrationMessage<RegistrationTemplatePayload> {
  static readonly type: string = 'registration:template:simple';

  private generatedMessageIdToken?: string;

  // Generated here, not by the mailer, so `build()` can persist the same
  // value on the MessageDelivery row and reuse it as the DSN ENVID.
  protected messageIdToken(): string {
    this.generatedMessageIdToken ??= ulid();

    return this.generatedMessageIdToken;
  }

  protected requestDsn(): boolean {
    return true;
  }

  protected from(): Address {
    const from = super.from();
    const address = typeof from === 'string' ? from : from?.address;
    if (!address) {
      // This is purely defensive since the base class never returns undefined
      throw new ApiError(
        httpStatus.INTERNAL_SERVER_ERROR,
        'Invalid email from address',
      );
    }
    const senderName = typeof from === 'string' ? undefined : from?.name;
    const eventName = translate(this.payload.event.name, this.locale()) ?? '';

    return {
      name: senderName ? `${eventName} | ${senderName}` : eventName,
      address,
    };
  }

  protected subject(): string | Promise<string> {
    let template = this.payload.message.subject.trim();

    // Templates saved by the rich-text editor are HTML; flatten them first.
    if (template.startsWith('<p>') && template.endsWith('</p>')) {
      template = htmlToText(template, { wordwrap: false });
    }

    // A subject is plain text, so values must not be HTML-escaped.
    const subject = renderTemplate(
      template,
      this.context(this.renderChanges('text'), this.renderInstructions('text')),
      'text',
    );

    // A header can't span lines
    return subject.replace(/\s+/g, ' ').trim();
  }

  protected replyTo(): AddressLike | undefined {
    if (this.payload.message.replyTo) {
      return this.payload.message.replyTo;
    }
    return this.contact().to;
  }

  protected priority(): MailPriority {
    const priority = this.payload.message.priority;
    if (priority === 'low' || priority === 'normal' || priority === 'high') {
      return priority;
    }

    return super.priority();
  }

  /**
   * The `registration.changes` token. Only the "updated" trigger has a
   * previous version to diff, so elsewhere the token renders to nothing
   * rather than breaking the mail.
   */
  protected renderChanges(_format: 'html' | 'text'): string {
    return '';
  }

  /**
   * What the registration costs, as quoted at submission — like the event's
   * price: a number in major units and the text with its currency. Empty on
   * registrations from before quotes.
   */
  private quotedPrice(event: Event) {
    const { quotedAmount, currency } = this.payload.registration;
    if (quotedAmount === null) {
      return { price: null, priceWithCurrency: null };
    }
    const code = currency ?? event.currency;

    return {
      price: fromMinorUnits(quotedAmount, code),
      priceWithCurrency: formatMoney(quotedAmount, code, this.locale()),
    };
  }

  /**
   * The payment just recorded ("payment received"), and what is asked for
   * and how to pay (requests, reminders, confirmations). Empty elsewhere.
   */
  private paymentContext(
    instructions: string,
  ): RegistrationMessageContext['payment'] {
    const { payment, paymentDue } = this.payload;
    const locale = this.locale();
    const money = (minor: number | null | undefined, currency: string) =>
      minor === null || minor === undefined
        ? { value: null, text: null }
        : {
            value: fromMinorUnits(minor, currency),
            text: formatMoney(minor, currency, locale),
          };

    const received = payment
      ? money(payment.amount, payment.currency)
      : money(null, '');
    const outstanding = payment
      ? money(payment.outstanding, payment.currency)
      : paymentDue
        ? money(paymentDue.outstanding, paymentDue.currency)
        : money(null, '');
    const requested = paymentDue
      ? money(paymentDue.requested, paymentDue.currency)
      : money(null, '');
    const transfer = paymentDue?.options.find(
      (option) => option.kind === 'bank_transfer',
    );

    return {
      amount: received.value,
      amountWithCurrency: received.text,
      paidOn: payment ? formatDate(payment.paidOn, locale, NUMERIC_DATE) : null,
      outstanding: outstanding.value,
      outstandingWithCurrency: outstanding.text,
      requested: requested.value,
      requestedWithCurrency: requested.text,
      dueOn: paymentDue?.dueOn
        ? formatDate(paymentDue.dueOn, locale, NUMERIC_DATE)
        : null,
      reminderNumber: paymentDue?.reminderNumber ?? null,
      instructions,
      bankTransfer: {
        holder: transfer?.holder ?? null,
        iban: transfer?.iban ?? null,
        bic: transfer?.bic ?? null,
      },
    };
  }

  /**
   * The `payment.instructions` token: every way to pay with the amount asked
   * for and the reference. Empty without a way to pay.
   */
  private renderInstructions(format: 'html' | 'text'): string {
    const { paymentDue, registration } = this.payload;
    if (!paymentDue || paymentDue.options.length === 0) {
      return '';
    }
    const t = this.getTg();
    const amount = formatMoney(
      paymentDue.requested ?? paymentDue.outstanding,
      paymentDue.currency,
      this.locale(),
    );
    const reference = registration.paymentReference;
    const values = {
      options: paymentDue.options,
      amount,
      reference: paymentDue.reference ?? reference,
      payUrl: paymentDue.payUrl ?? null,
    };
    const labels = {
      bankTransfer: t('registration:email.payment.bankTransfer'),
      holder: t('registration:email.payment.holder'),
      iban: t('registration:email.payment.iban'),
      bic: t('registration:email.payment.bic'),
      amount: t('registration:email.payment.amount'),
      reference: t('registration:email.payment.reference'),
      cash: t('registration:email.payment.cash', { amount, reference }),
      payPage: t('registration:email.payment.payPage'),
    };

    return format === 'text'
      ? renderInstructionsText(values, labels)
      : renderInstructionsHtml(values, labels);
  }

  private mailAnswers?: MailAnswers;
  private mailInternalValues?: PrintedInternalValues;

  private internalValues(): PrintedInternalValues {
    return (this.mailInternalValues ??= printedInternalValues(
      this.payload.internalFields ?? [],
      this.payload.registration.customData,
      { language: this.contact().locale, locale: this.locale() },
    ));
  }

  /**
   * The answers a template may print, as shown in the template's language:
   * special-category ones cleared through the form (architecture/privacy.md, 6). Done
   * here, at render time, so the mail shows the snapshot it was queued with. A
   * form that can't be read yields none — never all of them.
   */
  private answers(): MailAnswers {
    if (this.mailAnswers) {
      return this.mailAnswers;
    }

    const { event, registration } = this.payload;
    try {
      // `freePlaces` only feeds `visibleIf`, which moves no stored answer.
      const form = new RegistrationForm(
        { ...event, freePlaces: 0 },
        registration.group,
        this.contact().locale,
      ).load(registration.data);
      const stored = { ...form.withoutSensitiveAnswers() };
      // A tag no question carries is missing.
      const tagged: Partial<Record<string, unknown[]>> =
        form.extractEventData('displayValue');

      this.mailAnswers = {
        // Dates like the other dates: in the registration's full locale.
        data: form.displayData(this.locale()),
        role: tagged.role?.[0],
        stored,
      };
    } catch (error) {
      logger.warn(
        `Registration ${registration.id}: answers left out of the mail, form unreadable: ${describeError(error)}`,
      );
      this.mailAnswers = { data: {}, role: undefined, stored: {} };
    }

    return this.mailAnswers;
  }

  /**
   * Listed field by field, so a new column never becomes printable by
   * accident. Event texts follow the template's language (the group's), dates
   * the registration's full locale.
   */
  private context(
    changes: string,
    instructions: string,
  ): RegistrationMessageContext {
    const { event, registration } = this.payload;
    const contact = this.contact();
    const eventContext = translateEventContext(event, contact);
    const locale = this.locale();
    const country = (code: string | null) =>
      code ? countryName(code, contact.locale) : null;
    const answers = this.answers();
    const internal = this.internalValues();
    const displayedRole =
      typeof answers.role === 'string' && answers.role ? answers.role : null;

    return {
      event: {
        name: eventContext.name,
        organizer: eventContext.organizer,
        contactEmail: eventContext.contactEmail,
        countries: event.countries
          .map((code) => countryName(code, contact.locale))
          .join(', '),
        startAt: formatDate(event.startAt, locale, NUMERIC_DATE_TIME),
        endAt: formatDate(event.endAt, locale, NUMERIC_DATE_TIME),
        minAge: event.minAge,
        maxAge: event.maxAge,
        maxParticipants: eventContext.maxParticipants,
        location: eventContext.location,
        price: eventContext.price,
        priceWithCurrency: eventContext.priceWithCurrency,
      },
      registration: {
        id: registration.id,
        data: answers.data,
        computedData: {
          firstName: registration.firstName,
          lastName: registration.lastName,
          dateOfBirth: registration.dateOfBirth
            ? formatDate(registration.dateOfBirth, locale, NUMERIC_DATE)
            : null,
          gender: registration.gender,
          address: {
            street: registration.street,
            city: registration.city,
            zipCode: registration.zipCode,
            country: country(registration.country),
          },
          // By the choice's label; the stored value without a role question.
          role: displayedRole ?? registration.role,
          emails: registration.emails ?? [],
          phoneNumbers: registration.phoneNumbers ?? [],
        },
        customData: internal.printed,
        changes,
        status: registration.status,
        ...this.quotedPrice(event),
        // For the transfer description; organizers add their bank details.
        reference: registration.paymentReference,
        locale: registration.locale,
        group: country(registration.group),
        values: {
          role: registration.role,
          group: registration.group,
          data: answers.stored,
          customData: internal.stored,
        },
        createdAt: formatDate(
          registration.createdAt,
          locale,
          NUMERIC_DATE_TIME,
          event.timezone,
        ),
        updatedAt: formatDate(
          registration.updatedAt ?? registration.createdAt,
          locale,
          NUMERIC_DATE_TIME,
          event.timezone,
        ),
      },
      payment: this.paymentContext(instructions),
    };
  }

  protected attachments(): Promise<MailAttachment[]> {
    return resolve(FileService).getMailAttachments(
      this.payload.message.attachments,
    );
  }

  async build(): Promise<BuiltMail> {
    const mail = await super.build();

    const message = this.payload.message;
    const messageDeliveryService = resolve(MessageDeliveryService);
    try {
      await messageDeliveryService.createDelivery(
        this.payload.registration,
        {
          kind: message.kind,
          id: message.id,
          attachments: message.attachments,
        },
        {
          subject: mail.subject,
          // The mail keeps its values; the durable copy keeps only the labels.
          body: redactChangeValues(mail.html ?? mail.text ?? ''),
          priority: mail.priority,
          to: mail.to ? addressLikeToString(mail.to) : undefined,
          cc: mail.cc ? addressLikeToString(mail.cc) : undefined,
          bcc: mail.bcc ? addressLikeToString(mail.bcc) : undefined,
          replyTo: mail.replyTo ? addressLikeToString(mail.replyTo) : undefined,
          bounceCorrelationId: mail.messageId,
          batchId: this.payload.batchId,
        },
      );
    } catch (err) {
      // Bookkeeping, not a precondition for sending.
      logger.warn(
        `Failed to record message delivery for registration ${this.payload.registration.id} (message ${message.id}): ${describeError(err)}`,
      );
    }

    return mail;
  }

  async afterSend(result: SendMailResult): Promise<void> {
    if (!result.rejected.includes(this.payload.email)) {
      return;
    }

    // Defensive: messageIdToken() always returns a value here.
    const messageId = this.messageId();
    if (!messageId) {
      return;
    }

    // Same shape and handling as an async DSN report, so reuse the exact
    // function the bounce-mailbox job feeds.
    await processBounceResults([
      { correlationId: messageId, action: 'failed' },
    ]);
  }

  // The template is the registration's group's, so the event's texts placed
  // into it follow the language of the group's country. The mail's own chrome (footer,
  // sender name) stays in the participant's language.
  private contact() {
    return eventContactFor(this.payload.event, this.payload.registration);
  }

  private renderBody(): string {
    const template = this.payload.message.body;

    // The list is our markup, so like buttons it goes in after sanitizing. The
    // placeholder is random, so an answer can't fake one. No list, no
    // placeholder: `{{#if registration.changes}}` must stay false.
    const list = this.renderChanges('html');
    const placeholder = list ? `changes-${ulid()}` : '';
    // The payment instructions go in the same way.
    const instructions = this.renderInstructions('html');
    const instructionsPlaceholder = instructions ? `payment-${ulid()}` : '';
    const html = renderTemplate(
      template,
      this.context(placeholder, instructionsPlaceholder),
      'html',
    );
    const body = renderEmailLinks(html);
    const withChanges = placeholder
      ? insertChangesBlock(body, placeholder, list)
      : body;

    return instructionsPlaceholder
      ? insertInstructionsBlock(
          withChanges,
          instructionsPlaceholder,
          instructions,
        )
      : withChanges;
  }

  /** Subject and body as this recipient would get them, without sending. */
  async preview(): Promise<{ subject: string; body: string }> {
    try {
      return {
        subject: await this.subject(),
        body: this.renderBody(),
      };
    } catch (error) {
      // A placeholder typo is the manager's to fix, not a server fault.
      if (error instanceof TemplateError) {
        throw new ApiError(httpStatus.BAD_REQUEST, error.message);
      }
      throw error;
    }
  }

  protected content(): Content | Promise<Content> {
    const body = this.renderBody();
    // The hidden preheader is flattened to plain text here, before `build()`
    // redacts the mail's HTML for the durable copy — by then there is no
    // `change-value` span left for that redaction to strip. Redact first so a
    // changed value can never survive into the preview text either.
    const preview = htmlToPreviewText(redactChangeValues(body));

    return {
      template: 'registration-message',
      context: {
        preview,
        body,
        eventName: translate(this.payload.event.name, this.locale()) ?? '',
        reason: this.reason(),
        // Art. 13 information has to stay reachable after submission, and the
        // message body is manager-authored — so the link belongs in the footer
        // we control, not in a template they may delete.
        privacyUrl: generateWebUrl('event.privacy', {
          eventId: this.payload.event.id,
        }),
        privacyLabel: this.getTg()('registration:email.privacyLink'),
      } satisfies LocalContext<RegistrationMessageProps>,
    };
  }

  protected static prepareForRegistration(
    event: Event,
    registration: Registration,
    message: RenderableMessage,
    internalFields: InternalField[],
    extras: RegistrationMessageExtras = {},
  ): RegistrationTemplatePayload[] | null {
    const emails = Array.from(new Set(registration.emails));
    if (emails.length === 0) {
      logger.warn(`Registration ${registration.id} has no emails defined.`);
      return null;
    }

    const batchId = ulid();

    return emails.map((email) => ({
      event,
      registration,
      message,
      email,
      internalFields,
      ...extras,
      batchId,
    }));
  }

  static async enqueueForAll(
    this: typeof RegistrationTemplateMessage,
    event: Event,
    registrations: Registration[],
    message: RenderableMessage,
    extras: RegistrationMessageExtras = {},
  ): Promise<void> {
    const internalFields = await resolve(InternalFieldDefinitions).ofEvent(
      event.id,
    );
    const payloads = registrations.flatMap(
      (registration) =>
        this.prepareForRegistration(
          event,
          registration,
          message,
          internalFields,
          extras,
        ) ?? [],
    );

    await this.enqueueBulk(payloads);
  }
}
