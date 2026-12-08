import {
  rateLimit,
  ipKeyGenerator,
  type Options,
  type RateLimitRequestHandler,
} from 'express-rate-limit';
import type { Request } from 'express';
import config from '#config/index';
import { redisStore } from '#core/rate-limit/redis-store';

export type RateLimitPolicy = Omit<
  Partial<Options>,
  'skip' | 'keyGenerator'
> & {
  /**
   * Counted per signed-in user rather than per IP, where many users share
   * one network (a camp's Wi-Fi). Anonymous requests still count per IP.
   */
  perUser?: boolean;
};

// Pinned here rather than inherited from express-rate-limit's own default, so
// an upstream change can't silently move every window in the app.
const DEFAULT_WINDOW_MS = 60 * 1000;

export function createRateLimiter(
  name: string,
  { perUser = false, ...policy }: RateLimitPolicy,
): RateLimitRequestHandler {
  return rateLimit({
    windowMs: DEFAULT_WINDOW_MS,
    ...policy,
    // In memory unless Redis is configured. A Redis outage lets requests
    // through rather than failing every one of them.
    ...(config.rateLimit.store === 'redis' && {
      store: redisStore(name),
      passOnStoreError: true,
    }),
    skip: () => config.rateLimit.disabled,
    keyGenerator: (req: Request) =>
      perUser && req.user
        ? `${name}:user:${(req.user as { id: string }).id}`
        : `${name}:${ipKeyGenerator(req.ip ?? '')}`,
  });
}
