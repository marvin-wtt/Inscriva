import { PaymentRequestedMessage } from '#app/registration/messages/payment-requested.mail';
import { PaymentReminderMessage } from '#app/registration/messages/payment-reminder.mail';

/** The triggers whose mails are about a request; their bounces stop reminders. */
export const PAYMENT_REQUEST_TRIGGERS = [
  PaymentRequestedMessage.trigger,
  PaymentReminderMessage.trigger,
];
