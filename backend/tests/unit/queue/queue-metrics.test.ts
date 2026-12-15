import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { metrics } from '#core/metrics/metrics.registry';
import { PrometheusMetricsBackend } from '#core/metrics/prometheus.backend';
import { QueueManager } from '#core/queue/QueueManager';
import type { AppConfig } from '#config/index';

vi.mock('#core/logger', () => ({
  default: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));
// Shared drivers, unused here; they would load config and the database.
vi.mock('#core/queue/DatabaseQueue', () => ({ DatabaseQueue: class {} }));
vi.mock('#core/queue/RedisQueue', () => ({ RedisQueue: class {} }));

let manager: QueueManager;

beforeEach(() => {
  metrics.configure(new PrometheusMetricsBackend());
  manager = new QueueManager({
    queue: { driver: 'memory' },
  } as unknown as AppConfig);
});

afterEach(async () => {
  vi.useRealTimers();
  await manager.close();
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
    const queue = manager.create<null>('test');
    queue.process(() => new Promise((resolve) => setTimeout(resolve, 200)));

    // Due at once, but nothing takes it for a second.
    await queue.pause();
    await queue.add('waits', null);
    await vi.advanceTimersByTimeAsync(1000);
    await queue.resume();
    await vi.advanceTimersByTimeAsync(1000);
    // Started the moment its delay ran out: a delay is not waiting.
    await queue.add('delayed', null, { delay: 1000 });
    await vi.advanceTimersByTimeAsync(2000);

    const wait = 'inscriva_queue_job_wait_time_seconds';
    const run = 'inscriva_queue_job_duration_seconds';
    expect(await sample(`${wait}_count{queue="test"}`)).toBe(2);
    // The queue picks up jobs every 50 ms: 1000 ms paused, then 50 ms.
    expect(await sample(`${wait}_sum{queue="test"}`)).toBeCloseTo(1.05);
    expect(await sample(`${run}_sum{queue="test"}`)).toBeCloseTo(0.4);
  });

  it('reports a queue it cannot read as an error, not as a count', async () => {
    const broken = manager.create('broken');
    manager.create('fine');
    vi.spyOn(broken, 'jobCounts').mockRejectedValue(new Error('down'));

    const { body } = await metrics.exposition();

    expect(body).toContain(
      'inscriva_queue_jobs{queue="fine",queue_driver="memory",state="pending"} 0',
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
