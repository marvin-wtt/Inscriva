import type { PaymentBankAccount } from '../../entities/index.js';
import { fromMinorUnits } from '../../utils/money.js';

const MAX_NAME = 70;
const MAX_AMOUNT = 999_999_999.99;

/**
 * The content of an EPC QR code ("GiroCode"), which banking apps scan to fill
 * in a SEPA transfer (EPC069-12, version 002). `null` where the standard has
 * none: other currencies than the euro, or an account without its holder.
 */
export function epcQrPayload(
  account: PaymentBankAccount,
  payment: { amount: number; currency: string; reference: string },
): string | null {
  const holder = account.holder?.replace(/\s+/g, ' ').trim();
  const amount = fromMinorUnits(payment.amount, payment.currency);
  if (
    payment.currency !== 'EUR' ||
    !holder ||
    amount <= 0 ||
    amount > MAX_AMOUNT
  ) {
    return null;
  }

  return [
    'BCD',
    '002',
    '1', // UTF-8
    'SCT',
    account.bic ?? '',
    holder.slice(0, MAX_NAME),
    account.iban.replace(/\s+/g, ''),
    `EUR${amount.toFixed(2)}`,
    '', // Purpose
    '', // Structured reference
    payment.reference,
  ].join('\n');
}
