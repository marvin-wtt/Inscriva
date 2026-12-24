import { describe, expect, it } from 'vitest';
import {
  depositAmount,
  depositRequestAmount,
  dueDateFor,
  isRequestOverdue,
  nextReminderOn,
  requestTarget,
  requestedOpen,
} from '../../../../src/domain/payment/index.js';

const full = { amount: null };
const deposit = (amount: number) => ({ amount });
const unpaid = (amountDue: number | null) => ({ amountDue, amountPaid: 0 });

describe('requestTarget', () => {
  it('is null without a request', () => {
    expect(requestTarget([], unpaid(20000))).toBeNull();
  });

  it('is the amount due for a full request', () => {
    expect(requestTarget([full], unpaid(20000))).toBe(20000);
  });

  it('adds up the deposits so far', () => {
    expect(requestTarget([deposit(5000)], unpaid(20000))).toBe(5000);
    expect(requestTarget([deposit(5000), deposit(3000)], unpaid(20000))).toBe(
      8000,
    );
  });

  it('asks for everything once the rest is requested', () => {
    expect(requestTarget([deposit(5000), full], unpaid(20000))).toBe(20000);
  });

  it('never exceeds the amount due', () => {
    expect(requestTarget([deposit(5000)], unpaid(3000))).toBe(3000);
    expect(requestTarget([full], unpaid(null))).toBe(0);
  });
});

describe('requestedOpen', () => {
  it('is the target less what was paid', () => {
    expect(
      requestedOpen([deposit(5000)], { amountDue: 20000, amountPaid: 2000 }),
    ).toBe(3000);
  });

  it('counts an overpaid deposit towards the rest', () => {
    expect(
      requestedOpen([deposit(5000), full], {
        amountDue: 20000,
        amountPaid: 8000,
      }),
    ).toBe(12000);
  });

  it('is zero once met, or without a request', () => {
    expect(
      requestedOpen([deposit(5000)], { amountDue: 20000, amountPaid: 6000 }),
    ).toBe(0);
    expect(requestedOpen([], { amountDue: 20000, amountPaid: 0 })).toBe(0);
  });
});

describe('an amount due raised after a full request', () => {
  const asked = [{ amount: null, askedTotal: 10000 }];

  it('is not asked for once the request was met', () => {
    const paid = { amountDue: 12000, amountPaid: 10000 };
    expect(requestTarget(asked, paid)).toBe(10000);
    expect(requestedOpen(asked, paid)).toBe(0);
  });

  it('is part of a request that is still open', () => {
    const open = { amountDue: 12000, amountPaid: 4000 };
    expect(requestedOpen(asked, open)).toBe(8000);
  });

  it('follows a lowered amount', () => {
    expect(requestedOpen(asked, { amountDue: 8000, amountPaid: 0 })).toBe(8000);
  });
});

describe('depositAmount', () => {
  const balance = { amountDue: 34900, outstanding: 34900, currency: 'EUR' };

  it('takes a fixed amount as it is', () => {
    expect(depositAmount({ amount: 10000 }, balance)).toBe(10000);
  });

  it('rounds a percentage to whole currency units', () => {
    // 20 % of 349.00 is 69.80
    expect(depositAmount({ percent: 20 }, balance)).toBe(7000);
  });

  it('never asks for more than is open', () => {
    const partlyPaid = { ...balance, outstanding: 4000 };
    expect(depositAmount({ amount: 10000 }, partlyPaid)).toBe(4000);
    expect(depositAmount({ percent: 50 }, partlyPaid)).toBe(4000);
  });
});

describe('depositRequestAmount', () => {
  const open = (
    asked: number,
    before: { amount: number | null }[],
    amountPaid: number,
  ) => {
    const amount = depositRequestAmount(asked, before, amountPaid);
    return requestedOpen([...before, { amount }], {
      amountDue: 20000,
      amountPaid,
    });
  };

  it('is the deposit when nothing was paid', () => {
    expect(depositRequestAmount(5000, [], 0)).toBe(5000);
  });

  it('asks for the whole deposit beside what was paid unasked', () => {
    expect(open(5000, [], 5000)).toBe(5000);
    expect(open(10000, [], 3000)).toBe(10000);
  });

  it('asks for the whole next deposit once the last was paid', () => {
    expect(open(3000, [deposit(5000)], 5000)).toBe(3000);
    expect(open(3000, [deposit(5000)], 6000)).toBe(3000);
  });

  it('adds to a deposit that is still open', () => {
    expect(open(3000, [deposit(5000)], 2000)).toBe(6000);
  });

  it('asks for a deposit after a full request', () => {
    expect(open(5000, [full], 1000)).toBe(5000);
  });
});

describe('dueDateFor', () => {
  const settings = {
    dueRule: 'AFTER_REQUEST' as const,
    dueDays: 14,
    dueDate: null,
    minDueDays: 7,
  };

  it('counts days after the request', () => {
    expect(dueDateFor(settings, '2027-01-03', '2027-07-01')).toBe('2027-01-17');
  });

  it('uses a fixed date', () => {
    expect(
      dueDateFor(
        { ...settings, dueRule: 'FIXED_DATE', dueDate: '2027-05-01' },
        '2027-01-03',
        '2027-07-01',
      ),
    ).toBe('2027-05-01');
  });

  it('counts days before the event starts', () => {
    expect(
      dueDateFor(
        { ...settings, dueRule: 'BEFORE_START', dueDays: 28 },
        '2027-01-03',
        '2027-07-01',
      ),
    ).toBe('2027-06-03');
  });

  it('gives a late request at least the minimum time', () => {
    expect(
      dueDateFor(
        { ...settings, dueRule: 'FIXED_DATE', dueDate: '2027-05-01' },
        '2027-04-29',
        '2027-07-01',
      ),
    ).toBe('2027-05-06');
  });
});

describe('nextReminderOn', () => {
  const settings = { reminderAfterDays: 3, reminderIntervalDays: 7 };
  const since = '2027-01-01';

  it('waits some days after the due date', () => {
    expect(
      nextReminderOn(
        { dueOn: '2027-01-17', reminderCount: 0, remindedOn: null },
        settings,
        since,
      ),
    ).toBe('2027-01-20');
  });

  it('then waits an interval after the last reminder', () => {
    expect(
      nextReminderOn(
        { dueOn: '2027-01-17', reminderCount: 1, remindedOn: '2027-01-20' },
        settings,
        since,
      ),
    ).toBe('2027-01-27');
  });

  it('follows a moved due date', () => {
    expect(
      nextReminderOn(
        { dueOn: '2027-02-15', reminderCount: 1, remindedOn: '2027-01-20' },
        settings,
        since,
      ),
    ).toBe('2027-02-18');
  });

  it('counts from when reminders were switched on', () => {
    expect(
      nextReminderOn(
        { dueOn: '2026-11-01', reminderCount: 0, remindedOn: null },
        settings,
        '2027-01-10',
      ),
    ).toBe('2027-01-13');
  });
});

describe('isRequestOverdue', () => {
  it('is past the due date with something open', () => {
    expect(isRequestOverdue({ dueOn: '2027-01-17' }, 100, '2027-01-18')).toBe(
      true,
    );
  });

  it('is not on the due date or once met', () => {
    expect(isRequestOverdue({ dueOn: '2027-01-17' }, 100, '2027-01-17')).toBe(
      false,
    );
    expect(isRequestOverdue({ dueOn: '2027-01-17' }, 0, '2027-01-18')).toBe(
      false,
    );
  });
});
