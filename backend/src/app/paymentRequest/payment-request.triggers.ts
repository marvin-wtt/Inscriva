import { PaymentRequestedMessage } from '#app/registration/messages/payment-requested.mail';
import { PaymentReminderMessage } from '#app/registration/messages/payment-reminder.mail';

/** The triggers whose mails are about a request. */
export const PAYMENT_REQUEST_TRIGGERS = [
  PaymentRequestedMessage.trigger,
  PaymentReminderMessage.trigger,
] as const;

export type PaymentRequestTrigger = (typeof PAYMENT_REQUEST_TRIGGERS)[number];

export function isPaymentRequestTrigger(
  trigger: string | null,
): trigger is PaymentRequestTrigger {
  return PAYMENT_REQUEST_TRIGGERS.some((known) => known === trigger);
}
