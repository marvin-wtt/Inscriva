import { toMinorUnits } from '@inscriva/common/utils';
import type { ReceiptScanResult } from '@inscriva/common/entities';
import type { ScannedReceipt } from '#app/receiptScan/receipt-scan.provider';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Intl.NumberFormat would accept any three letters; this is the real list.
const CURRENCIES = new Set(Intl.supportedValuesOf('currency'));

/**
 * The scan in the expense's terms: minor units, and the event's currency
 * when the receipt names none.
 */
export function toScanResult(
  scanned: ScannedReceipt,
  eventCurrency: string,
): ReceiptScanResult {
  const named = scanned.currency?.toUpperCase();
  const currency = named && CURRENCIES.has(named) ? named : eventCurrency;
  const minor =
    scanned.total !== undefined ? toMinorUnits(scanned.total, currency) : 0;
  // A total that rounds to nothing is no amount to fill in.
  const amount = minor > 0 ? minor : undefined;

  return {
    amount,
    currency: amount !== undefined ? currency : undefined,
    date: scanned.date && DATE.test(scanned.date) ? scanned.date : undefined,
    vendor: scanned.vendor?.slice(0, 255),
  };
}
