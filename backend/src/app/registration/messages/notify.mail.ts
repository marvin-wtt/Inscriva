import type { Event, RegistrationStatus } from '#generated/prisma/client.js';
import type { Registration } from '#app/registration/registration.types';
import { eventContactFor, translateEventContext } from '#app/event/event.util';
import { MailBase } from '#core/mail/mail.base';
import type { AddressLike, Content } from '#core/mail/mail.types';
import { generateWebUrl } from '#utils/url';
import { uniqueLowerCase } from '#utils/string';
import { resolveActionCardText } from '#core/mail/actionCardText';
import type {
  RegistrationManagerNotificationProps,
  LocalContext,
} from '#views/emails/types';

// One text per status the registration starts in, so the contact sees at a
// glance whether they have to act: a pending registration waits for them, a
// flagged one (`displayedProofRecords`) needs a careful review.
const NOTIFICATION_KEYS = {
  ACCEPTED: 'accepted',
  WAITLISTED: 'waitlisted',
  PENDING: 'pending',
} as const satisfies Record<RegistrationStatus, string>;

export class RegistrationNotifyMessage extends MailBase<{
  event: Event;
  registration: Registration;
}> {
  static readonly type = 'registration:notify';

  protected getTranslationOptions() {
    const notificationKey = this.payload.registration.displayedProofRecords
      ? 'review'
      : NOTIFICATION_KEYS[this.payload.registration.status];

    return {
      namespace: 'registration',
      keyPrefix: `email.managerNotification.${notificationKey}`,
    };
  }

  protected to(): AddressLike {
    return this.contact().to;
  }

  protected locale(): string {
    return this.contact().locale;
  }

  private contact() {
    return eventContactFor(this.payload.event, this.payload.registration);
  }

  protected replyTo(): AddressLike | undefined {
    return uniqueLowerCase(this.payload.registration.emails ?? []);
  }

  protected subject(): string {
    const t = this.getT();
    const event = this.createEventContext();

    return t('subject', { event });
  }

  protected content(): Content {
    const t = this.getT();
    const event = this.payload.event;
    const registration = this.payload.registration;
    const eventContext = this.createEventContext();

    const url = generateWebUrl(
      'management.event.participants',
      { eventId: event.id },
      {
        registrationId: registration.id,
      },
    );

    const vars = { event: eventContext, registration };

    return {
      template: 'registration-manager-notification',
      context: {
        eventName: eventContext.name,
        ...resolveActionCardText(t, vars),
        url,
      } satisfies LocalContext<RegistrationManagerNotificationProps>,
    };
  }

  private createEventContext() {
    return translateEventContext(this.payload.event, this.contact());
  }
}
