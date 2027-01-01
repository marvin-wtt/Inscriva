import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { metrics } from '#core/metrics/metrics.registry';
import { PrometheusMetricsBackend } from '#core/metrics/prometheus.backend';
import { QueueManager } from '#core/queue/QueueManager';
import { modelMock } from '../utils/orm-mock.js';
import { DatabaseQueue } from '#core/queue/DatabaseQueue';

vi.mock('#core/logger', () => ({
  default: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));
const Job = modelMock();
vi.mock('#core/database/orm.client', () => ({ models: () => ({ Job }) }));

let manager: QueueManager;

beforeEach(() => {
  metrics.configure(new PrometheusMetricsBackend());
  manager = new QueueManager();
  Job.aggregate.mockResolvedValue({ count: 0 });
  Job.updateAndCount.mockResolvedValue(1);
});

afterEach(async () => {
  await manager.close();
  vi.useRealTimers();
  vi.restoreAllMocks();
  metrics.configure(undefined);
});

async function sample(prefix: string): Promise<number | undefined> {
  const { body } = await metrics.exposition();
  const line = body.split('\n').find((l) => l.startsWith(prefix));
  return line ? Number(line.split(' ').at(-1)) : undefined;
}

describe('queue metrics', () => {
  it('measures the wait before a job starts apart from its run time', async () => {
    vi.useFakeTimers();
    vi.spyOn(DatabaseQueue.prototype, 'poll')
      .mockResolvedValue(null)
      .mockResolvedValueOnce({
        id: 'job-1',
        name: 'waits',
        payload: null,
        attempt: 1,
        readyAt: new Date(Date.now() - 1000),
      });
    manager
      .create<null>('test')
      .process(() => new Promise((resolve) => setTimeout(resolve, 200)));
    await vi.advanceTimersByTimeAsync(500);

    const wait = 'inscriva_queue_job_wait_time_seconds';
    const run = 'inscriva_queue_job_duration_seconds';
    expect(await sample(`${wait}_count{queue="test"}`)).toBe(1);
    expect(await sample(`${wait}_sum{queue="test"}`)).toBeCloseTo(1);
    expect(await sample(`${run}_sum{queue="test"}`)).toBeCloseTo(0.2);
  });

  it('reports a queue it cannot read as an error, not as a count', async () => {
    const broken = manager.create('broken');
    manager.create('fine');
    vi.spyOn(broken, 'jobCounts').mockRejectedValue(new Error('down'));

    const { body } = await metrics.exposition();

    expect(body).toContain(
      'inscriva_queue_jobs{queue="fine",state="pending"} 0',
    );
    expect(body).not.toContain('inscriva_queue_jobs{queue="broken"');
    expect(
      await sample('inscriva_queue_collection_errors_total{queue="broken"}'),
    ).toBeGreaterThanOrEqual(1);
  });

  it('gives up on a queue whose store does not answer', async () => {
    vi.useFakeTimers();
    const hanging = manager.create('hanging');
    vi.spyOn(hanging, 'jobCounts').mockReturnValue(new Promise(() => {}));

    const scrape = metrics.exposition();
    await vi.advanceTimersByTimeAsync(3000);
    const { body } = await scrape;

    expect(body).not.toContain('inscriva_queue_jobs{queue="hanging"');
  });
});
