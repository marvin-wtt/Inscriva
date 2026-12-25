import { AsyncLocalStorage } from 'node:async_hooks';
import { setTimeout } from 'node:timers/promises';
import type { PrismaClient } from '#generated/prisma/client';
import { isTransactionConflict } from '#core/database/errors';
import logger from '#core/logger';

/** The client handed to an interactive `$transaction` callback. */
export type PrismaTransaction = Parameters<
  Parameters<PrismaClient['$transaction']>[0]
>[0];

export type TransactionOptions = Parameters<PrismaClient['$transaction']>[1] & {
  /**
   * Runs the transaction again when the database rolled it back for a
   * concurrent one. Only for an `fn` whose every effect is in the database,
   * since it may run several times.
   */
  retryOnConflict?: boolean;
};

const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 50;

const storage = new AsyncLocalStorage<PrismaTransaction>();

/** The transaction the current call chain runs in, if any. */
export function currentTransaction(): PrismaTransaction | undefined {
  return storage.getStore();
}

/**
 * Runs `fn` in a transaction that everything it calls joins implicitly. Inside
 * an open transaction it joins that one, and `options` are ignored.
 */
export async function transactional<T>(
  client: PrismaClient,
  fn: (tx: PrismaTransaction) => Promise<T>,
  options?: TransactionOptions,
): Promise<T> {
  const open = storage.getStore();
  if (open) {
    return fn(open);
  }

  const { retryOnConflict = false, ...prismaOptions } = options ?? {};

  for (let attempt = 1; ; attempt++) {
    try {
      return await client.$transaction(
        (tx) => storage.run(tx, () => fn(tx)),
        prismaOptions,
      );
    } catch (error) {
      if (
        !retryOnConflict ||
        attempt >= MAX_ATTEMPTS ||
        !isTransactionConflict(error)
      ) {
        throw error;
      }
      logger.debug({ err: error }, 'Transaction conflict, trying again');
      // Jittered, so the transactions that collided don't do so again.
      await setTimeout(RETRY_DELAY_MS * attempt * (0.5 + Math.random()));
    }
  }
}
