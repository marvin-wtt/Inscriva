import { describe, expect, it, vi } from 'vitest';
import { Prisma, type PrismaClient } from '#generated/prisma/client';
import {
  currentTransaction,
  transactional,
  type PrismaTransaction,
} from '#core/database/transaction';

function fakeClient() {
  const tx = {} as PrismaTransaction;
  const $transaction = vi.fn(
    (fn: (tx: PrismaTransaction) => Promise<unknown>) => fn(tx),
  );
  return {
    client: { $transaction } as unknown as PrismaClient,
    tx,
    $transaction,
  };
}

describe('transactional', () => {
  it('exposes the transaction to everything the callback calls', async () => {
    const { client, tx } = fakeClient();

    const seen = await transactional(client, async () => {
      await Promise.resolve();
      return currentTransaction();
    });

    expect(seen).toBe(tx);
    expect(currentTransaction()).toBeUndefined();
  });

  it('joins an open transaction instead of starting another', async () => {
    const { client, tx, $transaction } = fakeClient();

    const inner = await transactional(client, () =>
      transactional(client, (joined) => Promise.resolve(joined)),
    );

    expect(inner).toBe(tx);
    expect($transaction).toHaveBeenCalledOnce();
  });

  describe('on a conflict', () => {
    const conflict = new Prisma.PrismaClientKnownRequestError('Deadlock', {
      code: 'P2034',
      clientVersion: 'test',
    });

    it('runs again when asked to', async () => {
      const { client, $transaction } = fakeClient();
      const fn = vi
        .fn<() => Promise<string>>()
        .mockRejectedValueOnce(conflict)
        .mockResolvedValueOnce('done');

      await expect(
        transactional(client, fn, { retryOnConflict: true }),
      ).resolves.toBe('done');
      // Prisma rejects options it doesn't know
      expect($transaction).toHaveBeenLastCalledWith(expect.anything(), {});
    });

    it('gives up after three attempts', async () => {
      const { client } = fakeClient();
      const fn = vi.fn(() => Promise.reject(conflict));

      await expect(
        transactional(client, fn, { retryOnConflict: true }),
      ).rejects.toBe(conflict);
      expect(fn).toHaveBeenCalledTimes(3);
    });

    it('does not run again by default, or for other errors', async () => {
      const { client } = fakeClient();
      const conflicting = vi.fn(() => Promise.reject(conflict));
      const failing = vi.fn(() => Promise.reject(new Error('Other')));

      await expect(transactional(client, conflicting)).rejects.toBe(conflict);
      await expect(
        transactional(client, failing, { retryOnConflict: true }),
      ).rejects.toThrow('Other');
      expect(conflicting).toHaveBeenCalledOnce();
      expect(failing).toHaveBeenCalledOnce();
    });
  });
});
