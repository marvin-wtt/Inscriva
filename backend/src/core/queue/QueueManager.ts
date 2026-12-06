import type {
  PrunedJobs,
  Queue,
  QueueJobCounts,
  QueueOptions,
} from '#core/queue/Queue';
import { RedisQueue } from '#core/queue/RedisQueue';
import { DatabaseQueue } from '#core/queue/DatabaseQueue';
import { MemoryQueue } from '#core/queue/MemoryQueue';
import type { AppConfig } from '#config/index';
import logger from '#core/logger';
import { injectable } from 'inversify';
import { Config } from '#core/ioc/decorators';
import { metrics } from '#core/metrics/metrics.registry';
import type { Observation } from '#core/metrics/metrics.types';

const JOB_STATES = ['pending', 'delayed', 'active', 'failed'] as const;

@injectable()
export class QueueManager {
  protected queues: Record<string, Queue<unknown, unknown>> = {};

  public constructor(@Config() private readonly config: AppConfig) {
    metrics.observableGauge<'queue' | 'state'>(
      {
        name: 'inscriva.queue.jobs',
        description:
          'Jobs waiting or running, by state. Read from the shared queue ' +
          'store, so every instance reports the same totals (aggregate with ' +
          'max, not sum) unless the driver is memory.',
        unit: '{job}',
        labels: ['queue', 'state'],
      },
      () => this.jobCountObservations(),
    );
  }

  private async jobCountObservations() {
    const observations: Observation<'queue' | 'state'>[] = [];
    await Promise.all(
      this.all().map(async (queue) => {
        let counts: QueueJobCounts;
        try {
          counts = await queue.jobCounts();
        } catch {
          // Left out; the health check reports a queue it can't read.
          return;
        }
        for (const state of JOB_STATES) {
          observations.push({
            value: counts[state],
            labels: { queue: queue.name, state },
          });
        }
      }),
    );

    return observations;
  }

  all(): Queue<unknown, unknown>[] {
    return Object.values(this.queues);
  }

  get(name: string): Queue<unknown, unknown> | undefined {
    return this.queues[name];
  }

  async close(): Promise<void> {
    const results = await Promise.allSettled(
      this.all().map((queue) => Promise.resolve(queue.close())),
    );

    results
      .filter((result) => result.status === 'rejected')
      .forEach((result) => {
        logger.error({ err: result.reason }, 'Failed to close queue');
      });
  }

  /**
   * Prunes every queue by its own retention. The database driver also prunes
   * jobs left under names no queue registers any more; Redis keeps nothing
   * past its retention (`removeOnComplete`/`removeOnFail`).
   */
  async prune(): Promise<PrunedJobs> {
    const results = await Promise.all(this.all().map((queue) => queue.prune()));
    if (this.config.queue.driver === 'database') {
      results.push(
        await DatabaseQueue.pruneUnregistered(Object.keys(this.queues)),
      );
    }

    return results.reduce(
      (sum, result) => ({
        completed: sum.completed + result.completed,
        failed: sum.failed + result.failed,
      }),
      { completed: 0, failed: 0 },
    );
  }

  create<P, R = void, N extends string = string>(
    name: string,
    options?: Partial<QueueOptions>,
  ): Queue<P, R, N> {
    if (name in this.queues) {
      throw new Error(`Queue ${name} already exists.`);
    }

    const queue = this.createImpl<P, R, N>(name, options);
    this.queues[name] = queue;

    logger.info(`Created ${queue.type} queue: '${name}'`);

    return queue;
  }

  private createImpl<P, R, N extends string>(
    queue: string,
    options?: Partial<QueueOptions>,
  ): Queue<P, R, N> {
    if (this.config.queue.driver === 'redis') {
      return new RedisQueue<P, R, N>(queue, options);
    }
    if (this.config.queue.driver === 'database') {
      return new DatabaseQueue<P, R, N>(queue, options);
    }

    return new MemoryQueue<P, R, N>(queue, options);
  }
}
