import { setTimeout } from 'node:timers/promises';
import { isTransactionConflict } from '#core/database/errors';
import logger from '#core/logger';

const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 50;

/** Runs a transaction again, a few times, while it loses to a concurrent one. */
export async function retryConflicts<T>(run: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run();
    } catch (error) {
      if (attempt >= MAX_ATTEMPTS || !isTransactionConflict(error)) {
        throw error;
      }
      logger.debug({ err: error }, 'Transaction conflict, trying again');
      // Jittered, so the transactions that collided don't do so again.
      await setTimeout(RETRY_DELAY_MS * attempt * (0.5 + Math.random()));
    }
  }
}
