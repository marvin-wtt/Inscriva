import { MemoryStore, type Options, type Store } from 'express-rate-limit';
import httpStatus from 'http-status';
import config from '#config/index';
import logger from '#core/logger';
import ApiError from '#core/router/ApiError';
import { redisStore } from '#core/rate-limit/redis-store';

interface AttemptLimitPolicy {
  /** Attempts allowed per key within the window, until one succeeds. */
  limit: number;
  windowMs: number;
  /** For the 429 that `attempt` throws. */
  message?: string;
}

const limits = new Set<AttemptLimit>();

/** Forgets every count; for tests, which share one process. */
export async function resetAttemptLimits(): Promise<void> {
  for (const limit of limits) {
    await limit.resetAll();
  }
}

/**
 * Attempts per key, counted by the caller and cleared on success: for what
 * only the handler can tell succeeded, unlike a limiter's per-request
 * middleware. Shares the limiters' stores, so it is shared between instances
 * whenever they are.
 */
export class AttemptLimit {
  private readonly store: Store;

  constructor(
    name: string,
    private readonly policy: AttemptLimitPolicy,
  ) {
    this.store =
      config.rateLimit.store === 'redis' ? redisStore(name) : new MemoryStore();
    // A store that can't start lets requests through, like any other outage
    void Promise.resolve(
      this.store.init?.({ windowMs: policy.windowMs } as Options),
    ).catch((err: unknown) => {
      logger.error({ err }, 'Attempt limit store failed to start');
    });
    limits.add(this);
  }

  /**
   * Counts an attempt before it is checked, so concurrent ones can't all slip
   * under the limit; throws a 429 past it. Call `reset` when it succeeds.
   */
  async attempt(key: string): Promise<void> {
    if (!(await this.allow(key))) {
      throw new ApiError(
        httpStatus.TOO_MANY_REQUESTS,
        this.policy.message ?? 'Too many attempts. Try again later.',
      );
    }
  }

  /** Like `attempt`, for a caller that must not tell when it was refused. */
  async allow(key: string): Promise<boolean> {
    const hits = await this.run(() => this.store.increment(key));

    return !hits || hits.totalHits <= this.policy.limit;
  }

  async reset(key: string): Promise<void> {
    await this.run(() => this.store.resetKey(key));
  }

  async resetAll(): Promise<void> {
    await this.store.resetAll?.();
  }

  // As the limiters do: off when disabled, and a store outage lets requests through
  private async run<T>(
    operation: () => T | Promise<T>,
  ): Promise<T | undefined> {
    if (config.rateLimit.disabled) {
      return undefined;
    }

    try {
      return await operation();
    } catch (err) {
      logger.error({ err }, 'Attempt limit store error');
      return undefined;
    }
  }
}
