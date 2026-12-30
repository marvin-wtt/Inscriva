import { beforeEach, describe, expect, it, vi } from 'vitest';

// The models of the client itself, and of each transaction it opens.
const { client, transaction } = vi.hoisted(() => ({
  client: { name: 'client' },
  transaction: vi.fn(),
}));

vi.mock('@prisma/orm-postgres/runtime', () => ({
  default: () => ({ orm: { public: client }, transaction }),
}));

const { models, ormTransaction } = await import('#core/database/orm.client');

beforeEach(() => {
  transaction.mockReset();
  transaction.mockImplementation((fn: (tx: object) => Promise<unknown>) =>
    fn({ orm: { public: { name: 'transaction' } } }),
  );
});

describe('ormTransaction', () => {
  it('exposes the transaction to everything the callback calls', async () => {
    const seen = await ormTransaction(async () => {
      await Promise.resolve();
      return models();
    });

    expect(seen).toEqual({ name: 'transaction' });
    expect(models()).toBe(client);
  });

  it('joins an open transaction instead of starting another', async () => {
    const [outer, inner] = await ormTransaction(async () => [
      models(),
      await ormTransaction(() => Promise.resolve(models())),
    ]);

    expect(inner).toBe(outer);
    expect(transaction).toHaveBeenCalledOnce();
  });

  describe('on a conflict', () => {
    const conflict = Object.assign(new Error('Deadlock'), {
      sqlState: '40P01',
    });

    it('runs again when asked to', async () => {
      const fn = vi
        .fn<() => Promise<string>>()
        .mockRejectedValueOnce(conflict)
        .mockResolvedValueOnce('done');

      await expect(ormTransaction(fn, { retryOnConflict: true })).resolves.toBe(
        'done',
      );
      // Prisma rejects options it doesn't know
      expect(transaction).toHaveBeenLastCalledWith(expect.anything(), {});
    });

    it('gives up after three attempts', async () => {
      const fn = vi.fn(() => Promise.reject(conflict));

      await expect(ormTransaction(fn, { retryOnConflict: true })).rejects.toBe(
        conflict,
      );
      expect(fn).toHaveBeenCalledTimes(3);
    });

    it('does not run again by default, or for other errors', async () => {
      const conflicting = vi.fn(() => Promise.reject(conflict));
      const failing = vi.fn(() => Promise.reject(new Error('Other')));

      await expect(ormTransaction(conflicting)).rejects.toBe(conflict);
      await expect(
        ormTransaction(failing, { retryOnConflict: true }),
      ).rejects.toThrow('Other');
      expect(conflicting).toHaveBeenCalledOnce();
      expect(failing).toHaveBeenCalledOnce();
    });
  });
});
