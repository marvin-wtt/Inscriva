import { RegistrationEventMessage } from './event.mail.js';

export class PaymentRequestedMessage extends RegistrationEventMessage {
  static readonly trigger = 'payment_requested';
  static readonly type = 'registration:template:payment_requested';
}
