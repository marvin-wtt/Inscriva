import { MemoryStore, type Options, type Store } from 'express-rate-limit';
import httpStatus from 'http-status';
import config from '#config/index';
import logger from '#core/logger';
import ApiError from '#core/router/ApiError';
import { redisStore } from '#core/rate-limit/redis-store';

interface AttemptLimitPolicy {
  /** Failures allowed per key within the window. */
  limit: number;
  windowMs: number;
  message: string;
}

/**
 * Failed attempts per key, counted by the caller: for failures only the
 * handler can tell apart, unlike a limiter's per-request middleware. Shares the
 * limiters' stores, so it is shared between instances whenever they are.
 */
export class AttemptLimit {
  private readonly store: Store;

  constructor(
    name: string,
    private readonly policy: AttemptLimitPolicy,
  ) {
    this.store =
      config.rateLimit.store === 'redis' ? redisStore(name) : new MemoryStore();
    void this.store.init?.({ windowMs: policy.windowMs } as Options);
  }

  /** Throws a 429 once the key has used up its failures. */
  async assertAllowed(key: string): Promise<void> {
    const info = await this.attempt(() => this.store.get?.(key));
    if (info && info.totalHits >= this.policy.limit) {
      throw new ApiError(httpStatus.TOO_MANY_REQUESTS, this.policy.message);
    }
  }

  async registerFailure(key: string): Promise<void> {
    await this.attempt(() => this.store.increment(key));
  }

  async reset(key: string): Promise<void> {
    await this.attempt(() => this.store.resetKey(key));
  }

  // As the limiters do: off when disabled, and a store outage lets requests through
  private async attempt<T>(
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
