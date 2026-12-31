import { randomInt } from 'node:crypto';
import { increment } from '#core/database/expressions';
import { found } from '#core/database/found';
import { models } from '#core/database/orm.client';
import {
  formatPaymentReference,
  REFERENCE_ALPHABET,
  REFERENCE_CODE_LENGTH,
} from '@inscriva/common/domain/payment';

/**
 * The next receipt, payout, income or transfer number of an event, never
 * reused. The row lock serializes concurrent callers until the caller's
 * transaction ends; so does the one in `nextPaymentReference`.
 */
export async function nextFinanceNumber(
  eventId: string,
  sequence: keyof typeof COUNTERS,
): Promise<number> {
  const counter = COUNTERS[sequence];
  const finance = found(
    await models()
      .EventFinance.where({ eventId })
      .updateFirst((row, { fns }) => {
        const next = increment(fns.raw, row[counter]);
        const data: Partial<Record<Counter, typeof next>> = { [counter]: next };
        return data;
      }),
  );

  return finance[counter];
}

const COUNTERS = {
  receipt: 'lastReceiptNumber',
  payout: 'lastPayoutNumber',
  income: 'lastIncomeNumber',
  transfer: 'lastTransferNumber',
} as const;

type Counter = (typeof COUNTERS)[keyof typeof COUNTERS];

/** A new registration's transfer reference: `K7MX-0042`. */
export async function nextPaymentReference(eventId: string): Promise<string> {
  const finance = found(
    await models()
      .EventFinance.where({ eventId })
      .updateFirst((row, { fns }) => ({
        lastReferenceNumber: increment(fns.raw, row.lastReferenceNumber),
      })),
  );

  return formatPaymentReference(
    finance.referenceCode,
    finance.lastReferenceNumber,
  );
}

export function randomReferenceCode(): string {
  return Array.from(
    { length: REFERENCE_CODE_LENGTH },
    () => REFERENCE_ALPHABET[randomInt(REFERENCE_ALPHABET.length)],
  ).join('');
}

/** A reference code no event has yet: a new event's. */
export async function freeReferenceCode(): Promise<string> {
  // A million codes: a few tries only fail once nearly all are taken.
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = randomReferenceCode();
    const taken = await models()
      .EventFinance.where({ referenceCode: code })
      .first();
    if (!taken) {
      return code;
    }
  }

  throw new Error('No free transfer reference code found');
}
