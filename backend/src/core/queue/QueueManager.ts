import type {
  PrunedJobs,
  Queue,
  QueueJobCounts,
  QueueOptions,
} from '#core/queue/Queue';
import { DatabaseQueue } from '#core/queue/DatabaseQueue';
import logger from '#core/logger';
import { injectable } from 'inversify';
import { metrics } from '#core/metrics/metrics.registry';
import type { Observation } from '#core/metrics/metrics.types';
import { withTimeout } from '#utils/promiseUtils';

const JOB_STATES = ['pending', 'delayed', 'active', 'failed'] as const;

type JobCountLabels = 'queue' | 'state';

// Well within Prometheus' default 10 s scrape timeout: a store that hangs
// must not take every other metric of the scrape down with it.
const COLLECTION_TIMEOUT_MS = 3000;

const collectionErrors = metrics.counter<'queue'>({
  name: 'inscriva.queue.collection.errors',
  description:
    'Scrapes on this instance that could not read the job counts of a queue ' +
    '(failed or timed out). That queue has no inscriva.queue.jobs series in ' +
    'the scrape, rather than a stale or zero count.',
  unit: '{error}',
  labels: ['queue'],
});

@injectable()
export class QueueManager {
  protected queues: Record<string, Queue<unknown, unknown>> = {};

  public constructor() {
    metrics.observableGauge<JobCountLabels>(
      {
        name: 'inscriva.queue.jobs',
        description:
          'Jobs waiting or running, by state. Read from the database, so ' +
          'every instance reports the same totals: aggregate with max.',
        unit: '{job}',
        labels: ['queue', 'state'],
      },
      () => this.jobCountObservations(),
    );
  }

  private async jobCountObservations() {
    const observations: Observation<JobCountLabels>[] = [];
    await Promise.all(
      this.all().map(async (queue) => {
        let counts: QueueJobCounts;
        try {
          counts = await withTimeout(
            queue.jobCounts(),
            COLLECTION_TIMEOUT_MS,
            'Timed out reading job counts',
          );
        } catch (err) {
          collectionErrors.add(1, { queue: queue.name });
          // Every scrape would repeat it; the health check reports it too.
          logger.debug({ err }, `Could not read job counts of ${queue.name}`);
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
   * Prunes every queue by its own retention, and jobs left under names no
   * queue registers any more.
   */
  async prune(): Promise<PrunedJobs> {
    const results = await Promise.all(this.all().map((queue) => queue.prune()));
    results.push(
      await DatabaseQueue.pruneUnregistered(Object.keys(this.queues)),
    );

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

    const queue = new DatabaseQueue<P, R, N>(name, options);
    this.queues[name] = queue;

    logger.info(`Created queue '${name}'`);

    return queue;
  }
}
