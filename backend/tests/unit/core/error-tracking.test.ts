import { afterEach, describe, expect, it, vi } from 'vitest';
import { errorTrackingRegistry } from '#core/errorTracking/errorTracking.registry';
import { reportLoggedError } from '#core/errorTracking/errorTracking.hook';
import type { ErrorTracker } from '#core/errorTracking/errorTracker.types';

vi.mock('#core/logger', () => ({
  default: { warn: vi.fn(), info: vi.fn() },
}));

const ERROR = 50;
const FATAL = 60;
const WARN = 40;

function tracker(overrides: Partial<ErrorTracker> = {}): ErrorTracker {
  return {
    name: () => 'test',
    captureException: vi.fn(),
    ...overrides,
  };
}

afterEach(() => {
  errorTrackingRegistry.configure([]);
});

describe('reportLoggedError', () => {
  const context = () => ({ requestId: 'req-1' });

  it.each([
    ['the sole argument', (err: Error) => [err]],
    ['`err`', (err: Error) => [{ err }, 'msg']],
  ])('reports an Error logged as %s', (_, args) => {
    const t = tracker();
    errorTrackingRegistry.configure([t]);
    const err = new Error('boom');

    reportLoggedError(args(err), ERROR, context);

    expect(t.captureException).toHaveBeenCalledWith(err, {
      requestId: 'req-1',
    });
  });

  it('reports at fatal', () => {
    const t = tracker();
    errorTrackingRegistry.configure([t]);

    reportLoggedError([new Error('crash')], FATAL, context);

    expect(t.captureException).toHaveBeenCalledOnce();
  });

  it('ignores lower levels and entries without an Error', () => {
    const t = tracker();
    errorTrackingRegistry.configure([t]);

    reportLoggedError([new Error('minor')], WARN, context);
    reportLoggedError(['just a message'], ERROR, context);
    reportLoggedError([{ err: 'not an Error' }, 'msg'], ERROR, context);

    expect(t.captureException).not.toHaveBeenCalled();
  });
});

describe('errorTrackingRegistry.flush', () => {
  it('flushes every tracker and survives one that fails', async () => {
    const ok = vi.fn().mockResolvedValue(undefined);
    errorTrackingRegistry.configure([
      tracker({ flush: vi.fn().mockRejectedValue(new Error('down')) }),
      tracker({ flush: ok }),
      tracker(),
    ]);

    await expect(errorTrackingRegistry.flush(100)).resolves.toBeUndefined();
    expect(ok).toHaveBeenCalledWith(100);
  });
});
