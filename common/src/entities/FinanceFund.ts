import type { Identifiable } from './Identifiable.js';
import type { Timestamps } from './Timestamps.js';
import type { Translatable } from './Translatable.js';
import type { BankAccount } from './Payout.js';

/** Transfers between two accounts go through the bank; any other is cash. */
export type FinanceFundKind = 'CASH' | 'ACCOUNT';

/**
 * Where an event's money is: a cash box, an account. Used funds are archived
 * instead of deleted; an event always keeps one active fund.
 */
export interface FinanceFund extends Identifiable, Timestamps {
  name: Translatable;
  kind: FinanceFundKind;
  /** An account's details, for transfers into it; never on a cash box. */
  bankAccount: BankAccount | null;
  /** What it held before the event's first record; counts only in its own balance. */
  openingBalance: number;
  position: number;
  archivedAt: string | null;
}

export interface FinanceFundCreateData {
  name: Translatable;
  kind?: FinanceFundKind | undefined;
  bankAccount?: BankAccount | null | undefined;
  openingBalance?: number | undefined;
}

export interface FinanceFundUpdateData {
  name?: Translatable | undefined;
  kind?: FinanceFundKind | undefined;
  bankAccount?: BankAccount | null | undefined;
  openingBalance?: number | undefined;
  /** `true` archives, `false` restores. */
  archived?: boolean | undefined;
}

/** The fund each group's registration fees go to by default. */
export type FinanceFeeFunds = Record<string, string>;

/**
 * A fund's money, in minor units: opening + income + fees − expenses
 * + refunds − payouts out + payouts back − transfers out + transfers in.
 * Only money that moved counts: no unpaid invoice, promise or agreed payout.
 */
export interface FinanceFundBalance {
  fundId: string;
  opening: number;
  income: number;
  /** Registration fees net of fee refunds, event currency only. */
  fees: number;
  expenses: number;
  refunds: number;
  paidOut: number;
  paidBack: number;
  transfersOut: number;
  transfersIn: number;
  balance: number;
}
