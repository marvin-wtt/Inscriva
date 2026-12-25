import {
  PAYMENT_OPTION_KINDS,
  type PaymentBankAccount,
  type PaymentOption,
  type PaymentOptionKind,
} from '../../entities/index.js';

/**
 * The ways a group can pay: the event's methods, a transfer only with an
 * account to send it to. The only place that decides it, for the mails and the
 * settings preview. Empty: the group can't be asked to pay, since no mail says
 * "pay, but we can't tell you how".
 */
export function paymentOptions(
  bankAccount: PaymentBankAccount | null,
  methods: readonly PaymentOptionKind[],
): PaymentOption[] {
  return PAYMENT_OPTION_KINDS.filter((kind) => methods.includes(kind)).flatMap(
    (kind): PaymentOption[] => {
      switch (kind) {
        case 'bank_transfer':
          return bankAccount ? [{ kind, ...bankAccount }] : [];
        case 'cash':
          return [{ kind }];
      }
    },
  );
}

/** What an event offers until it chooses: what its fee funds can take. */
export function defaultPaymentMethods(
  funds: readonly { cashBox: boolean }[],
): PaymentOptionKind[] {
  return PAYMENT_OPTION_KINDS.filter((kind) =>
    funds.some(({ cashBox }) => cashBox === (kind === 'cash')),
  );
}
