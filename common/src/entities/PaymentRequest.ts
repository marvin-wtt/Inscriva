import type { Translatable } from './Translatable.js';

/**
 * How a request's due date is set (architecture/payment-requests.md, Timing):
 * some days after the request, a fixed date, or some days before the event.
 */
export const PAYMENT_DUE_RULES = [
  'AFTER_REQUEST',
  'FIXED_DATE',
  'BEFORE_START',
] as const;
export type PaymentDueRule = (typeof PAYMENT_DUE_RULES)[number];

/**
 * An event's settings for asking registrations to pay. Both automations are
 * off unless a manager switches them on; the due-date settings also prefill
 * manual requests.
 */
export interface PaymentCollectionSettings {
  /** The ways to pay a request offers, for every group; at least one. */
  methods: PaymentOptionKind[];
  /** What a transfer says after its reference; `null`: the event's name. */
  referenceText: string | null;
  /** Requests a registration when it is accepted, beside its confirmation. */
  autoRequests: boolean;
  dueRule: PaymentDueRule;
  /** Days after the request, or before the start, by `dueRule`. */
  dueDays: number;
  /** `YYYY-MM-DD`, for `FIXED_DATE`. */
  dueDate: string | null;
  /** A due date is never sooner than this many days after its request. */
  minDueDays: number;
  /** Reminds overdue requests on their own. */
  autoReminders: boolean;
  reminderAfterDays: number;
  reminderIntervalDays: number;
  maxReminders: number;
}

/** The whole numbers each setting takes, both ends included. */
export const PAYMENT_COLLECTION_LIMITS = {
  dueDays: { min: 0, max: 365 },
  minDueDays: { min: 0, max: 365 },
  reminderAfterDays: { min: 0, max: 365 },
  reminderIntervalDays: { min: 1, max: 365 },
  maxReminders: { min: 1, max: 10 },
} as const;

export type PaymentCollectionUpdateData = Partial<PaymentCollectionSettings>;

/** The ways to pay an event can offer, in the order they are printed. */
export const PAYMENT_OPTION_KINDS = ['bank_transfer', 'cash'] as const;
export type PaymentOptionKind = (typeof PAYMENT_OPTION_KINDS)[number];

/** Where a transfer goes. */
export interface PaymentBankAccount {
  holder: string | null;
  iban: string;
  bic: string | null;
}

/** One way to pay, worked out from the event's methods and a group's fund. */
export type PaymentOption =
  ({ kind: 'bank_transfer' } & PaymentBankAccount) | { kind: 'cash' };

/** A group's fee fund and the account it can be paid into. */
export interface PaymentCollectionGroup {
  /** The group's country code; `null` for an event without groups. */
  group: string | null;
  fundId: string;
  fundName: Translatable;
  /** A cash box takes no transfers. */
  cashBox: boolean;
  /** `null` for a cash box, or an account without its IBAN. */
  bankAccount: PaymentBankAccount | null;
}

export interface PaymentCollection {
  settings: PaymentCollectionSettings;
  groups: PaymentCollectionGroup[];
}

/** A registration was asked to pay (part of) its fee by a date. */
export interface PaymentRequest {
  id: string;
  /**
   * Minor units a deposit adds to what was asked for before, including what
   * was paid unasked (`depositRequestAmount`); `null` for everything open.
   */
  amount: number | null;
  /** For a full request: the amount due when its mail last went out. */
  askedTotal: number | null;
  /** `YYYY-MM-DD` in the event's time zone. */
  dueOn: string;
  requestedAt: string;
  remindedAt: string | null;
  reminderCount: number;
  /** Whether the latest request or reminder mail bounced. */
  bounced: boolean;
}

/** A deposit: a fixed amount (minor units) or a percentage of the fee. */
export type PaymentDeposit = { amount: number } | { percent: number };

/** At most this many registrations per bulk request. */
export const MAX_BULK_PAYMENT_REQUESTS = 500;

export interface PaymentRequestCreateData {
  registrationIds: string[];
  /** The settings' due date when left out. */
  dueOn?: string | undefined;
  deposit?: PaymentDeposit | undefined;
}

/** Why a registration of a bulk request was not asked. */
export type PaymentRequestSkipReason =
  | 'NOT_ACCEPTED'
  | 'NOTHING_OPEN'
  | 'NO_PAYMENT_OPTIONS'
  | 'NO_TEMPLATE'
  | 'NO_EMAIL'
  /** A bulk deposit is only for those never asked: deposits add up. */
  | 'ALREADY_ASKED'
  /** Its email could not be queued; asking again is safe. */
  | 'FAILED';

export interface PaymentRequestResult {
  requested: string[];
  skipped: { registrationId: string; reason: PaymentRequestSkipReason }[];
}

export interface PaymentDueDateUpdateData {
  dueOn: string;
}

/**
 * Where a payment link leads. `SETTLED`: nothing asked for is open, though a
 * rest may follow a deposit. `CLOSED`: the registration no longer pays.
 */
export type PaymentPageStatus = 'OPEN' | 'SETTLED' | 'CLOSED';

/** What a payment link shows, to whoever holds it: no more than its mail said. */
export interface PaymentPage {
  status: PaymentPageStatus;
  eventName: Translatable;
  /** Answers questions about the payment. */
  contactEmails: string[];
  /** Whose registration it is. */
  name: string;
  /** As a transfer quotes it (`transferReference`). */
  reference: string;
  currency: string;
  /** Minor units still open of what was asked for. */
  amount: number;
  /** Minor units open in total. */
  outstanding: number;
  /** `YYYY-MM-DD`. */
  dueOn: string;
  /** Worked out when the page is opened; empty unless `OPEN`. */
  options: PaymentOption[];
}
