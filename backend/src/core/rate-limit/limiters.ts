import { createRateLimiter } from '#core/rate-limit/rate-limit';

export const authLimiter = createRateLimiter('Auth', {
  limit: 15,
  skipSuccessfulRequests: true,
});

// Counts every request: each one stores a login challenge, and issuing one
// always succeeds, so `authLimiter` would never count it
export const passkeyChallengeLimiter = createRateLimiter('PasskeyChallenge', {
  limit: 30,
});

export const generalLimiter = createRateLimiter('General', {
  limit: 250,
});

export const staticLimiter = createRateLimiter('Static', {
  limit: 500,
});
