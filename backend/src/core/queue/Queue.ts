import { runWithJobContext } from '#core/context/jobContext';
import logger from '#core/logger';
import { describeError } from '#utils/errors';
import { metrics } from '#core/metrics/metrics.registry';

const jobAttempts = metrics.counter<'queue' | 'outcome'>({
  name: 'inscriva.queue.job.attempts',
  description:
    'Job attempts run by this instance, by outcome: completed, retried ' +
    '(failed with attempts left) or failed (no attempts left).',
  unit: '{attempt}',
  labels: ['queue', 'outcome'],
});

const jobDuration = metrics.histogram<'queue'>({
  name: 'inscriva.queue.job.duration',
  description: 'How long job attempts on this instance took to run.',
  unit: 's',
  labels: ['queue'],
  buckets: [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60, 300],
});

const jobWait = metrics.histogram<'queue'>({
  name: 'inscriva.queue.job.wait_time',
  description:
    'How long job attempts waited between becoming due (enqueued, or their ' +
    'delay or retry backoff over) and starting on this instance. The redis ' +
    'driver reports first attempts only.',
  unit: 's',
  labels: ['queue'],
  buckets: [0.1, 0.5, 1, 2.5, 5, 10, 30, 60, 300, 900, 1800, 3600],
});

/** How long finished jobs are kept, in milliseconds; 0 deletes them at once. */
export interface QueueRetention {
  completed: number;
  failed: number;
}

const DAY = 24 * 60 * 60 * 1000;

export const DEFAULT_RETENTION: QueueRetention = {
  completed: 30 * DAY,
  failed: 90 * DAY,
};

export interface PrunedJobs {
  completed: number;
  failed: number;
}

export interface QueueOptions {
  maxAttempts: number;
  retryDelay: number; // milliseconds
  retryDelayType: 'fixed' | 'exponential';
  /**
   * How long a running job may go without a sign of life, in milliseconds,
   * before it counts as crashed. Not a limit on its run time: the worker
   * renews its reservation while the job runs.
   */
  stalledInterval: number;
  /** Redis only; the database driver counts a crash as an attempt. */
  maxStalledCount: number;
  // Payloads may hold personal data; keep them no longer than needed.
  retention: QueueRetention;
  limit?: {
    max: number;
    duration: number; // in milliseconds
  };
  repeat?: (
    | {
        cron: string; // Cron expression
      }
    | {
        interval: number; // Interval in milliseconds
      }
  ) & { limit?: number };
}

export interface JobOptions {
  delay?: number;
  priority?: number; // 1 is the highest
}

export type JobStatus =
  'DELAYED' | 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';

export interface SimpleJob<T> {
  name: string;
  payload: T;
}

/** A claimed job, as a driver hands it over for execution. */
export interface QueuedJob<T> extends SimpleJob<T> {
  id: string;
  /** 1-based, including the current attempt. */
  attempt: number;
  /** When the attempt became due, if the driver knows it. */
  readyAt?: Date;
}

export interface Job<T> extends SimpleJob<T> {
  id: string;
  queue: string;
  status: JobStatus;
  reservedAt: Date | null;
  runAt: Date | null;
  finishedAt: Date | null;
  error: unknown;
  attempts: number;
}

export interface QueueJobCounts {
  active: number;
  failed: number;
  pending: number;
  delayed: number;
}

export abstract class Queue<P, R = void, N extends string = string> {
  protected readonly options: QueueOptions = {
    maxAttempts: 5,
    stalledInterval: 30_000,
    maxStalledCount: 1,
    retryDelay: 5000,
    retryDelayType: 'exponential',
    retention: DEFAULT_RETENTION,
  };

  constructor(
    protected queue: string,
    options?: Partial<QueueOptions>,
  ) {
    this.options = {
      ...this.options,
      ...options,
    };
  }

  public get name(): string {
    return this.queue;
  }

  public process(handler: (job: SimpleJob<P>) => Promise<R>): void {
    this.consume((job) => this.execute(job, handler));
  }

  /**
   * Driver hook: deliver claimed jobs to `run`. A rejection means the attempt
   * failed and is already logged; the driver only handles retry bookkeeping.
   */
  protected abstract consume(run: (job: QueuedJob<P>) => Promise<R>): void;

  // Every attempt runs inside its job context, so all logs it produces —
  // including its failure below — are attributable to the job.
  private execute(
    job: QueuedJob<P>,
    handler: (job: SimpleJob<P>) => Promise<R>,
  ): Promise<R> {
    const context = {
      source: 'queue' as const,
      queue: this.queue,
      name: job.name,
      id: job.id,
      attempt: job.attempt,
    };

    return runWithJobContext(context, async () => {
      const labels = { queue: this.queue };
      if (job.readyAt) {
        jobWait.record(
          Math.max(0, Date.now() - job.readyAt.getTime()) / 1000,
          labels,
        );
      }
      const start = performance.now();
      logger.debug('Job started');
      try {
        const result = await handler({ name: job.name, payload: job.payload });
        const elapsed = performance.now() - start;
        const durationMs = Math.round(elapsed);
        logger.debug(
          { durationMs },
          `Job completed after ${durationMs.toString()} ms`,
        );
        jobDuration.record(elapsed / 1000, labels);
        jobAttempts.add(1, { ...labels, outcome: 'completed' });
        return result;
      } catch (error) {
        jobDuration.record((performance.now() - start) / 1000, labels);
        const attempt = job.attempt.toString();
        if (job.attempt < this.options.maxAttempts) {
          logger.warn(
            `Job failed on attempt ${attempt}, retrying: ${describeError(error)}`,
          );
          jobAttempts.add(1, { ...labels, outcome: 'retried' });
        } else {
          logger.error({ err: error }, `Job failed after ${attempt} attempts`);
          jobAttempts.add(1, { ...labels, outcome: 'failed' });
        }
        throw error;
      }
    });
  }

  public abstract get type(): string;

  public abstract all(status?: JobStatus): Promise<Job<P>[]>;

  public abstract count(): Promise<number>;

  public abstract jobCounts(): Promise<QueueJobCounts>;

  /** Throws when the queue's store can't be reached; reads no jobs. */
  public abstract ping(): Promise<void>;

  public abstract retryFailed(): Promise<void>;

  public abstract deleteFailed(): Promise<void>;

  /** Deletes finished jobs older than the queue's retention. */
  public abstract prune(): Promise<PrunedJobs>;

  public abstract add(name: N, payload: P, options?: JobOptions): Promise<void>;

  public abstract addBulk(
    jobs: { name: N; payload: P; options?: JobOptions }[],
  ): Promise<void>;

  public abstract close(): Promise<void> | void;

  public abstract pause(): Promise<void> | void;

  public abstract resume(): Promise<void> | void;
}
