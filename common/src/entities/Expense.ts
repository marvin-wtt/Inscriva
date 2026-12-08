import type { RecordView } from '#permissions';
import type { Identifiable } from './Identifiable.js';
import type { Ownable } from './Ownable.js';
import type { ServiceFile } from './ServiceFile.js';
import type { Timestamps } from './Timestamps.js';

/** A refund reduces its category's costs; `amount` is positive either way. */
export type ExpenseType = 'EXPENSE' | 'REFUND';

/**
 * Amounts are minor units of the event's currency. Neither `paidByUserId` nor
 * `paidByName` set means the fund `fundId` paid (or, for a refund, received).
 */
export interface Expense extends Identifiable, Ownable, Timestamps {
  receiptNumber: number;
  type: ExpenseType;
  amount: number;
  /** What the receipt says when it is in another currency; set together. */
  originalAmount: number | null;
  originalCurrency: string | null;
  /** `YYYY-MM-DD` on the receipt; `null` while the receipt is still to come. */
  date: string | null;
  /**
   * `YYYY-MM-DD` it was paid; `null` for an invoice still to pay, which
   * counts towards the costs and its payer's balance as `unpaid`, but not
   * yet towards a fund.
   */
  paidOn: string | null;
  description: string;
  /** Who was paid: a shop, a bus company. */
  vendor: string | null;
  categoryId: string | null;
  paidByUserId: string | null;
  paidByName: string | null;
  /** Set exactly when no person paid. */
  fundId: string | null;
  createdByUserId: string | null;
  files: ServiceFile[];
}

export interface ExpenseCreateData {
  type?: ExpenseType | undefined;
  amount: number;
  originalAmount?: number | null | undefined;
  originalCurrency?: string | null | undefined;
  date?: string | null | undefined;
  paidOn?: string | null | undefined;
  description: string;
  vendor?: string | null | undefined;
  categoryId?: string | null | undefined;
  paidByUserId?: string | null | undefined;
  /** Ignored when `paidByUserId` is set: the manager's name is snapshotted. */
  paidByName?: string | null | undefined;
  /** The paying fund when no person paid; the first fund when left out. */
  fundId?: string | null | undefined;
  /** Temporary uploads to attach as receipt files. */
  fileIds?: string[] | undefined;
}

export type ExpenseUpdateData = Partial<ExpenseCreateData>;

export interface ExpenseQuery {
  view?: RecordView | undefined;
  categoryId?: string | undefined;
  paidByUserId?: string | undefined;
  paidByName?: string | undefined;
  missingFile?: boolean | undefined;
}

export interface ReceiptScanStatus {
  available: boolean;
}

/**
 * What a receipt scan read off the receipt; a field the scanner wasn't sure
 * of is left out. `amount` is in minor units of `currency`.
 */
export interface ReceiptScanResult {
  amount?: number | undefined;
  currency?: string | undefined;
  /** `YYYY-MM-DD` */
  date?: string | undefined;
  vendor?: string | undefined;
}

export interface ReceiptScanData {
  fileId: string;
}
