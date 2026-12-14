import { afterEach, describe, expect, it, vi } from 'vitest';
import type { QueueManager } from '#core/queue/QueueManager';

const { queryRaw } = vi.hoisted(() => ({ queryRaw: vi.fn() }));

vi.mock('#core/database/database.client', () => ({
  default: { $queryRaw: queryRaw },
}));
vi.mock('#core/queue/QueueManager', () => ({ QueueManager: class {} }));

const { HealthService } = await import('#app/health/health.service');

function service(...pings: (() => Promise<void>)[]) {
  const queues = pings.map((ping, i) => ({ name: `queue-${i}`, ping }));
  return new HealthService({ all: () => queues } as unknown as QueueManager);
}

const reachable = () => Promise.resolve();

afterEach(() => {
  vi.useRealTimers();
  queryRaw.mockReset();
});

describe('HealthService', () => {
  it('reports only whether each part can be reached', async () => {
    queryRaw.mockResolvedValue([]);

    const health = await service(reachable, reachable).check();

    // Public: no queue names, job counts or memory figures.
    expect(health).toEqual({
      status: 'ok',
      version: expect.any(String),
      checks: { database: 'ok', queues: 'ok' },
    });
  });

  it('is degraded when any queue cannot be reached', async () => {
    queryRaw.mockResolvedValue([]);

    const health = await service(reachable, () =>
      Promise.reject(new Error('down')),
    ).check();

    expect(health).toMatchObject({
      status: 'degraded',
      checks: { database: 'ok', queues: 'error' },
    });
  });

  it('gives up on a store that does not answer', async () => {
    vi.useFakeTimers();
    queryRaw.mockReturnValue(new Promise(() => {}));

    const pending = service(reachable).check();
    await vi.advanceTimersByTimeAsync(3000);

    expect(await pending).toMatchObject({
      status: 'degraded',
      checks: { database: 'error', queues: 'ok' },
    });
  });
});
