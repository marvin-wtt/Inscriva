import type { Identifiable } from './Identifiable.js';
import type { ServiceFile } from './ServiceFile.js';
import type { Timestamps } from './Timestamps.js';

/** Money moved between two of the event's funds: neither a cost nor income. */
export interface FundTransfer extends Identifiable, Timestamps {
  number: number;
  /** The number with the event's prefix, as printed: `T3`. */
  label: string;
  fromFundId: string;
  toFundId: string;
  amount: number;
  /**
   * `YYYY-MM-DD` the money moved; `null` while a bank transfer is ordered
   * but not made. Cash moves as it is recorded, so always has one.
   */
  transferredOn: string | null;
  note: string | null;
  /** The slip's language. */
  locale: string;
  createdByUserId: string | null;
  /** Who recorded it, for the slip; `null` once the account is gone. */
  createdByName: string | null;
  /** The ATM or deposit slip, a bank statement, the signed print. */
  files: ServiceFile[];
}

export interface FundTransferCreateData {
  fromFundId: string;
  toFundId: string;
  amount: number;
  transferredOn: string | null;
  note?: string | null | undefined;
  /** The slip's language; the requester's when left out. */
  locale?: string | undefined;
  fileIds?: string[] | undefined;
}

export type FundTransferUpdateData = Partial<FundTransferCreateData>;
