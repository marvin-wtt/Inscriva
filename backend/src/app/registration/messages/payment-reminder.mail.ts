import { RegistrationEventMessage } from './event.mail.js';

export class PaymentReminderMessage extends RegistrationEventMessage {
  static readonly trigger = 'payment_reminder';
  static readonly type = 'registration:template:payment_reminder';
}
