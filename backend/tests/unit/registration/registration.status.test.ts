import { describe, expect, it, vi } from 'vitest';
import type { Prisma } from '#generated/prisma/client.js';
import { initialStatus } from '#app/registration/registration.status';

function transaction(taken: number) {
  const count = vi.fn().mockResolvedValue(taken);
  const tx = { registration: { count } } as unknown as Prisma.TransactionClient;

  return { tx, count };
}

const event = {
  id: 'event',
  confirmationMode: 'AUTOMATIC' as const,
  maxParticipants: 10,
};
const participant = { role: 'participant', group: null, flagged: false };

describe('initialStatus', () => {
  it('waits for a manager under manual confirmation, without counting places', async () => {
    const { tx, count } = transaction(0);

    await expect(
      initialStatus(tx, { ...event, confirmationMode: 'MANUAL' }, participant),
    ).resolves.toBe('PENDING');
    expect(count).not.toHaveBeenCalled();
  });

  it('waits for review when the proof wording differed', async () => {
    const { tx } = transaction(0);

    await expect(
      initialStatus(tx, event, { ...participant, flagged: true }),
    ).resolves.toBe('PENDING');
  });

  it('accepts staff even when the event is full', async () => {
    const { tx, count } = transaction(10);

    await expect(
      initialStatus(tx, event, { ...participant, role: 'counselor' }),
    ).resolves.toBe('ACCEPTED');
    expect(count).not.toHaveBeenCalled();
  });

  it('accepts a participant while places are left', async () => {
    const { tx } = transaction(9);

    await expect(initialStatus(tx, event, participant)).resolves.toBe(
      'ACCEPTED',
    );
  });

  it('waitlists a participant once the event is full', async () => {
    const { tx } = transaction(10);

    await expect(initialStatus(tx, event, participant)).resolves.toBe(
      'WAITLISTED',
    );
  });
});
