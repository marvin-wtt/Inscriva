import type {
  PaymentBalance,
  PaymentCollectionSettings,
  PaymentDeposit,
} from '../../entities/index.js';
import { addToDate } from '../../utils/calendarDate.js';
import { currencyFractionDigits } from '../../utils/money.js';

// Requests to pay and their reminders (architecture/payment-requests.md). A
// request holds no money: each has a target, and is met once the
// registration's total paid reaches it. No payment is assigned to a request.

/** A request as far as its target needs it. */
export interface RequestedAmount {
  /**
   * Minor units a deposit adds to the target (`depositRequestAmount`); `null`
   * for everything that is open.
   */
  amount: number | null;
  /** For a full request: the amount due when its mail last went out. */
  askedTotal?: number | null;
}

/**
 * What the latest of `requests` asks to have been paid in total: the sum of
 * every deposit so far, or the whole amount due once one asks for the rest;
 * capped at the amount due either way. Once a full request is met it stays met:
 * an amount due raised later was never asked for. `null` without requests.
 */
export function requestTarget(
  requests: readonly RequestedAmount[],
  balance: Pick<PaymentBalance, 'amountDue' | 'amountPaid'>,
): number | null {
  if (requests.length === 0) {
    return null;
  }
  const current = requests[requests.length - 1];
  const due = balance.amountDue ?? 0;
  if (current.amount === null) {
    const asked = current.askedTotal ?? due;
    return asked < due && balance.amountPaid >= asked ? asked : due;
  }
  const deposits = requests.reduce(
    (sum, request) => sum + (request.amount ?? 0),
    0,
  );

  return Math.min(deposits, due);
}

/** What the current request still asks for: its target less what was paid. */
export function requestedOpen(
  requests: readonly RequestedAmount[],
  balance: Pick<PaymentBalance, 'amountDue' | 'amountPaid'>,
): number {
  const target = requestTarget(requests, balance);

  return target === null ? 0 : Math.max(0, target - balance.amountPaid);
}

/**
 * What a deposit asks for: the fixed amount, or the percentage of the amount
 * due rounded to whole currency units. At most what is still open.
 */
export function depositAmount(
  deposit: PaymentDeposit,
  balance: Pick<PaymentBalance, 'amountDue' | 'outstanding' | 'currency'>,
): number {
  if ('amount' in deposit) {
    return Math.min(deposit.amount, balance.outstanding);
  }
  const unit = 10 ** currencyFractionDigits(balance.currency);
  const share = ((balance.amountDue ?? 0) * deposit.percent) / 100;

  return Math.min(Math.round(share / unit) * unit, balance.outstanding);
}

/**
 * What a request for `deposit` more stores as its amount, so that it asks for
 * exactly that. A target counts everything ever paid, so money that came in
 * beyond the deposits asked for so far is added.
 */
export function depositRequestAmount(
  deposit: number,
  requests: readonly RequestedAmount[],
  amountPaid: number,
): number {
  const asked = requests.reduce(
    (sum, request) => sum + (request.amount ?? 0),
    0,
  );

  return deposit + Math.max(0, amountPaid - asked);
}

/**
 * The due date for a request made on `requestedOn`: the rule's date, but
 * never sooner than `minDueDays` after the request, so a late acceptance gets
 * time to pay. Dates are `YYYY-MM-DD` in the event's time zone.
 */
export function dueDateFor(
  settings: Pick<
    PaymentCollectionSettings,
    'dueRule' | 'dueDays' | 'dueDate' | 'minDueDays'
  >,
  requestedOn: string,
  eventStartsOn: string,
): string {
  const earliest = addToDate(requestedOn, { days: settings.minDueDays });
  const byRule = (() => {
    switch (settings.dueRule) {
      case 'AFTER_REQUEST':
        return addToDate(requestedOn, { days: settings.dueDays });
      case 'FIXED_DATE':
        return settings.dueDate ?? earliest;
      case 'BEFORE_START':
        return addToDate(eventStartsOn, { days: -settings.dueDays });
    }
  })();

  return byRule > earliest ? byRule : earliest;
}

/** A request as far as its reminders need it. Dates are local. */
export interface ReminderState {
  dueOn: string;
  reminderCount: number;
  /** The local date of the last reminder, if any. */
  remindedOn: string | null;
}

/**
 * The first date the next automatic reminder may go out: some days after the
 * due date, then every interval after the last reminder. Moving the due date
 * moves it, but never resets the count. `remindersSince`, the local date
 * reminders were switched on, keeps a backlog from going out at once.
 */
export function nextReminderOn(
  request: ReminderState,
  settings: Pick<
    PaymentCollectionSettings,
    'reminderAfterDays' | 'reminderIntervalDays'
  >,
  remindersSince: string,
): string {
  const candidates = [
    addToDate(request.dueOn, { days: settings.reminderAfterDays }),
    addToDate(remindersSince, { days: settings.reminderAfterDays }),
  ];
  if (request.remindedOn) {
    candidates.push(
      addToDate(request.remindedOn, { days: settings.reminderIntervalDays }),
    );
  }

  return candidates.reduce((latest, date) => (date > latest ? date : latest));
}

/** Past its due date with something of its target still open. */
export function isRequestOverdue(
  request: { dueOn: string },
  open: number,
  today: string,
): boolean {
  return open > 0 && request.dueOn < today;
}
