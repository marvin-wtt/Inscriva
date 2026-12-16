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
