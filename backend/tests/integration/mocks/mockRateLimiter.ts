import { vi } from 'vitest';

vi.mock('#core/rate-limit/limiters', () => {
  const passThrough = (_req: any, _res: any, next: any) => next();

  return {
    authLimiter: passThrough,
    passkeyChallengeLimiter: passThrough,
    generalLimiter: passThrough,
    staticLimiter: passThrough,
  };
});

// The attempt limits stay real, but count in this worker only: Redis would
// share the counts with other workers and earlier runs
vi.mock('#core/rate-limit/redis-store', async () => {
  const { MemoryStore } = await import('express-rate-limit');

  return { redisStore: () => new MemoryStore() };
});
