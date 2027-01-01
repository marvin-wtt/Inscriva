import { afterEach, describe, expect, it, vi } from 'vitest';

const { pingDatabase } = vi.hoisted(() => ({ pingDatabase: vi.fn() }));

vi.mock('#core/database/orm.client', () => ({ pingDatabase }));

const { HealthService } = await import('#app/health/health.service');

afterEach(() => {
  vi.useRealTimers();
  pingDatabase.mockReset();
});

describe('HealthService', () => {
  it('reports only whether the database can be reached', async () => {
    pingDatabase.mockResolvedValue(undefined);

    const health = await new HealthService().check();

    // Public: no queue names, job counts or memory figures.
    expect(health).toEqual({
      status: 'ok',
      version: expect.any(String),
      checks: { database: 'ok' },
    });
  });

  it('is degraded when the database cannot be reached', async () => {
    pingDatabase.mockRejectedValue(new Error('down'));

    expect(await new HealthService().check()).toMatchObject({
      status: 'degraded',
      checks: { database: 'error' },
    });
  });

  it('gives up on a database that does not answer', async () => {
    vi.useFakeTimers();
    pingDatabase.mockReturnValue(new Promise(() => {}));

    const pending = new HealthService().check();
    await vi.advanceTimersByTimeAsync(3000);

    expect(await pending).toMatchObject({
      status: 'degraded',
      checks: { database: 'error' },
    });
  });
});
