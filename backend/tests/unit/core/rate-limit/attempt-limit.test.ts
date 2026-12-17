import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const config = vi.hoisted(() => ({
  rateLimit: { disabled: false, store: 'memory' as 'memory' | 'redis' },
}));

vi.mock('#config/index', () => ({ default: config }));
vi.mock('#core/logger', () => ({ default: { error: vi.fn() } }));

const { AttemptLimit } = await import('#core/rate-limit/attempt-limit');

const WINDOW_MS = 60_000;

const createLimit = () =>
  new AttemptLimit('Test', {
    limit: 3,
    windowMs: WINDOW_MS,
    message: 'Too many attempts',
  });

const attempts = async (
  limit: InstanceType<typeof AttemptLimit>,
  key: string,
  times: number,
) => {
  for (let i = 0; i < times; i++) {
    await limit.attempt(key);
  }
};

describe('AttemptLimit', () => {
  beforeEach(() => {
    config.rateLimit.disabled = false;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows attempts up to the limit and refuses the next', async () => {
    const limit = createLimit();
    await attempts(limit, 'key', 3);

    await expect(limit.attempt('key')).rejects.toMatchObject({
      statusCode: 429,
      message: 'Too many attempts',
    });
  });

  it('counts each key on its own', async () => {
    const limit = createLimit();
    await attempts(limit, 'a', 3);

    await expect(limit.attempt('b')).resolves.toBeUndefined();
  });

  it('starts over after a reset', async () => {
    const limit = createLimit();
    await attempts(limit, 'key', 3);

    await limit.reset('key');

    await expect(attempts(limit, 'key', 3)).resolves.toBeUndefined();
  });

  it('starts over once the window has passed', async () => {
    vi.useFakeTimers();
    const limit = createLimit();
    await attempts(limit, 'key', 3);

    vi.advanceTimersByTime(WINDOW_MS);

    await expect(limit.attempt('key')).resolves.toBeUndefined();
  });

  it('lets no more than the limit through when attempts arrive at once', async () => {
    const limit = createLimit();

    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () => limit.attempt('key')),
    );

    const allowed = results.filter((result) => result.status === 'fulfilled');
    expect(allowed.length).toBeLessThanOrEqual(3);
  });

  it('limits nothing while rate limiting is disabled', async () => {
    config.rateLimit.disabled = true;
    const limit = createLimit();

    await expect(attempts(limit, 'key', 10)).resolves.toBeUndefined();
  });
});
