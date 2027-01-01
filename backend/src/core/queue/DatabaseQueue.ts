import { optionalFilters } from '@prisma/orm-postgres/orm-client';
import {
  DEFAULT_RETENTION,
  type JobOptions,
  Queue,
  type Job,
  type JobStatus,
  type PrunedJobs,
  type QueueJobCounts,
  type QueueOptions,
  type QueuedJob,
} from '#core/queue/Queue';
import logger from '#core/logger';
import {
  type ModelFilter,
  models,
  ormTransaction,
} from '#core/database/orm.client';
import { INSERT_BATCHES_TIMEOUT_MS, inBatches } from '#core/database/batches';
import { storableText } from '#core/database/text';
import { describeError } from '#utils/errors';

const MAX_ERROR_LENGTH = 10_000;

type StoredStatus = Exclude<JobStatus, 'DELAYED'>;

interface NewJob {
  name: string;
  queue: string;
  status: StoredStatus;
  priority: number | undefined;
  runAt: Date;
  payload: unknown;
}

/**
 * Jobs in the `jobs` table. A job is delivered at least once: it runs again
 * when its worker crashes before the outcome is saved.
 *
 * A worker claims a job by setting `reservedAt` and renews it while the job
 * runs. A reservation nobody renewed for `stalledInterval` belonged to a
 * crashed worker, and the job is up for its next attempt. `attempts` tells the
 * claims apart, so a worker that lost its job can't touch it any more.
 */
export class DatabaseQueue<P, R, N extends string> extends Queue<P, R, N> {
  private handler: ((job: QueuedJob<P>) => Promise<R>) | null = null;
  private sleepResolve: (() => void) | null = null;
  private running = false;
  private closed = false;

  private workerLoopPromise: Promise<void> | null = null;
  private stalledCheckedAt = 0;

  private minSleepMs = 200;
  private maxSleepMs = 2000;
  private minErrorBackoffMs = 1000;
  private maxErrorBackoffMs = 30000;
  private maxSettleBackoffMs = 5000;
  private maxSettleMs = 5 * 60_000;

  public constructor(queue: string, options?: Partial<QueueOptions>) {
    super(queue, options);
  }

  public start() {
    if (this.running) {
      return;
    }
    this.running = true;

    // A paused loop may still be finishing its job. Resumed by then, it simply
    // carries on and the new one never starts; there is always only one.
    this.workerLoopPromise = (this.workerLoopPromise ?? Promise.resolve())
      .then(() => this.workerLoop())
      .catch((error: unknown) => {
        logger.error(
          `Fatal for queue ${this.queue} crashed: ${describeError(error)}`,
        );
      });
  }

  public async close() {
    if (this.closed) {
      return;
    }

    this.closed = true;
    this.running = false;

    this.wake();

    if (this.workerLoopPromise) {
      await this.workerLoopPromise;
    }
  }

  public pause() {
    this.assertOpen();

    this.running = false;
  }

  public resume() {
    this.assertOpen();

    if (!this.running) {
      this.start();
    }
  }

  protected consume(handler: (job: QueuedJob<P>) => Promise<R>): void {
    if (this.handler != null) {
      logger.warn('Queue handler already defined, overwriting it.');
    }

    this.handler = handler;
    if (!this.running) {
      this.start();
    }
  }

  /**
   * Inside `ormTransaction()` the job is part of the transaction: it exists,
   * and can run, only once that commits.
   */
  public async add(name: N, payload: P, options?: JobOptions): Promise<void> {
    this.assertOpen();

    const runAt = options?.delay
      ? new Date(Date.now() + options.delay)
      : new Date();

    await this.insert([
      {
        name,
        queue: this.queue,
        status: 'PENDING',
        priority: options?.priority,
        runAt,
        payload,
      },
    ]);

    this.wake();
  }

  public async addBulk(
    jobs: { name: N; payload: P; options?: JobOptions }[],
  ): Promise<void> {
    if (jobs.length === 0) {
      return;
    }

    this.assertOpen();

    const now = new Date();

    await this.insert(
      jobs.map((j) => ({
        name: j.name,
        queue: this.queue,
        status: 'PENDING' as const,
        priority: j.options?.priority,
        runAt: j.options?.delay
          ? new Date(now.getTime() + j.options.delay)
          : now,
        payload: j.payload,
      })),
    );

    this.wake();
  }

  private async insert(jobs: NewJob[]): Promise<void> {
    const batches = inBatches(jobs);
    const insertAll = async () => {
      for (const batch of batches) {
        // The payload is whatever JSON the queue's owner passes.
        await models().Job.createAndCount(batch as never);
      }
    };

    // One statement needs no transaction of its own.
    await (batches.length > 1
      ? ormTransaction(insertAll, { timeout: INSERT_BATCHES_TIMEOUT_MS })
      : insertAll());
  }

  private async workerLoop() {
    let sleepMs = 0;
    let errorSleepMs = 0;

    while (this.running) {
      if (!this.handler) {
        logger.info(
          `Worker for queue '${this.queue}' stopped (no handler defined)`,
        );
        this.pause();
        return;
      }

      try {
        await this.handleStalled();

        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        if (!this.running) {
          break;
        }

        const job = await this.poll();
        if (!job) {
          sleepMs =
            sleepMs === 0
              ? this.minSleepMs
              : Math.min(this.maxSleepMs, sleepMs * 2);

          await this.sleep(sleepMs);
          continue;
        }

        sleepMs = 0;
        errorSleepMs = 0;

        await this.processJob(job);
      } catch (error) {
        errorSleepMs =
          errorSleepMs === 0
            ? this.minErrorBackoffMs
            : Math.min(this.maxErrorBackoffMs, errorSleepMs * 2);

        logger.error(
          `Worker for queue '${this.queue}' encountered an error: ${describeError(error)}`,
        );
        await this.sleep(errorSleepMs);
      }
    }

    logger.info(`Worker for queue ${this.queue} stopped`);
  }

  private async processJob(job: QueuedJob<P>) {
    if (!this.handler) {
      throw new Error('No handler defined for the queue');
    }

    const renewal = setInterval(() => void this.renew(job), this.renewInterval);
    try {
      let save = () => this.complete(job);
      try {
        await this.handler(job);
      } catch (error) {
        save = () => this.release(job, error);
      }

      // Apart from the handler: a job that ran must not run again only because
      // its outcome could not be saved.
      await this.settle(job, save);
    } finally {
      clearInterval(renewal);
    }
  }

  private get renewInterval(): number {
    return this.options.stalledInterval / 3;
  }

  private async renew(job: QueuedJob<P>): Promise<void> {
    try {
      await this.reserved(job).updateAndCount({ reservedAt: new Date() });
    } catch (error) {
      // The next renewal may succeed in time.
      logger.warn(
        `Failed to renew the reservation of job ${job.id} in queue '${this.queue}': ${describeError(error)}`,
      );
    }
  }

  /** Matches the job only while this worker's attempt holds it. */
  private reserved(job: QueuedJob<P>) {
    return this.jobs('RUNNING').where({ id: job.id, attempts: job.attempt });
  }

  private jobs(status: StoredStatus) {
    return models().Job.where({ queue: this.queue, status });
  }

  /**
   * Saves a job's outcome, trying again while the database is unavailable.
   * Given up on shutdown or after `maxSettleMs`, the job counts as crashed.
   */
  private async settle(
    job: QueuedJob<P>,
    save: () => Promise<boolean>,
  ): Promise<void> {
    const giveUpAt = Date.now() + this.maxSettleMs;
    let backoffMs = this.minSleepMs;

    for (;;) {
      try {
        if (!(await save())) {
          logger.warn(
            `Job ${job.id} in queue '${this.queue}' was no longer reserved when it finished; it may run again`,
          );
        }
        return;
      } catch (error) {
        if (this.closed || Date.now() >= giveUpAt) {
          throw error;
        }
        logger.warn(
          `Failed to save the outcome of job ${job.id} in queue '${this.queue}', trying again: ${describeError(error)}`,
        );
      }

      await this.sleep(backoffMs);
      backoffMs = Math.min(this.maxSettleBackoffMs, backoffMs * 2);
    }
  }

  private sleep(ms: number) {
    if (ms <= 0 || this.closed) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      let resolved = false;
      const done = () => {
        if (resolved) {
          return;
        }
        resolved = true;
        clearTimeout(t);
        if (this.sleepResolve === done) {
          this.sleepResolve = null;
        }
        resolve();
      };
      const t = setTimeout(done, ms);
      this.sleepResolve = done;
    });
  }

  protected wake() {
    if (this.sleepResolve) {
      this.sleepResolve();
    }
  }

  async count(): Promise<number> {
    const { count } = await models()
      .Job.where({ queue: this.queue })
      .where((job) => job.status.in(['PENDING', 'RUNNING']))
      .aggregate((jobs) => ({ count: jobs.count() }));

    return count;
  }

  public async retryFailed(): Promise<void> {
    const batchSize = 10;
    const now = Date.now();

    const failed = await this.jobs('FAILED')
      .select('id')
      .orderBy((job) => job.createdAt.asc())
      .all();

    for (const [index, batch] of inBatches(failed, batchSize).entries()) {
      const ids = batch.map(({ id }) => id);
      await this.jobs('FAILED')
        .where((job) => job.id.in(ids))
        .updateAndCount({
          status: 'PENDING',
          attempts: 0,
          error: null,
          reservedAt: null,
          finishedAt: null,
          runAt: new Date(now + index * this.options.retryDelay),
        });
    }

    this.wake();
  }

  public async deleteFailed(): Promise<void> {
    await this.jobs('FAILED').deleteAndCount();
  }

  public async prune(): Promise<PrunedJobs> {
    return pruneFinished(
      (job) => job.queue.eq(this.queue),
      this.options.retention,
    );
  }

  /**
   * Finished jobs of queue names no running queue owns any more — renamed or
   * removed queues — by the default retention, so their payloads (which can
   * hold registration data) do not stay forever.
   */
  public static async pruneUnregistered(
    registered: string[],
  ): Promise<PrunedJobs> {
    return pruneFinished(
      (job) => job.queue.notIn(registered),
      DEFAULT_RETENTION,
    );
  }

  public async jobCounts(): Promise<QueueJobCounts> {
    const now = new Date();
    const [active, failed, pending, delayed] = await Promise.all([
      this.countJobs('RUNNING'),
      this.countJobs('FAILED'),
      this.countJobs('PENDING', (job) => job.runAt.lte(now)),
      this.countJobs('PENDING', (job) => job.runAt.gt(now)),
    ]);

    return { active, failed, pending, delayed };
  }

  private async countJobs(
    status: StoredStatus,
    filter?: ModelFilter<'Job'>,
  ): Promise<number> {
    const { count } = await this.jobs(status)
      .with((jobs) => filter && jobs.where(filter))
      .aggregate((jobs) => ({ count: jobs.count() }));

    return count;
  }

  public async all(status?: JobStatus): Promise<Job<P>[]> {
    const stored = status === 'DELAYED' ? 'PENDING' : status;
    const jobs = await models()
      .Job.where({ queue: this.queue })
      .with(optionalFilters({ status: stored }))
      .with(
        (rows) =>
          status === 'DELAYED' && rows.where((job) => job.runAt.gt(new Date())),
      )
      .orderBy((job) => job.createdAt.asc())
      .all();

    const isDelayed = (job: (typeof jobs)[number]) => {
      return (
        job.status === 'PENDING' && (job.runAt?.getTime() ?? 0) > Date.now()
      );
    };

    return jobs.map((job) => {
      const status = isDelayed(job) ? 'DELAYED' : job.status;

      return {
        ...job,
        status,
        payload: job.payload as P,
      };
    });
  }

  /** Puts jobs of crashed workers back, or fails those out of attempts. */
  private async handleStalled(): Promise<void> {
    const now = Date.now();
    if (now - this.stalledCheckedAt < this.renewInterval) {
      return;
    }

    const stalled = () =>
      this.jobs('RUNNING').where((job) =>
        job.reservedAt.lt(new Date(now - this.options.stalledInterval)),
      );
    const error = 'The worker stopped while running the job';

    const failed = await stalled()
      .where((job) => job.attempts.gte(this.options.maxAttempts))
      .updateAndCount({
        status: 'FAILED',
        reservedAt: null,
        runAt: null,
        error,
        finishedAt: new Date(),
      });
    if (failed > 0) {
      logger.error(
        `${failed.toString()} stalled job(s) in queue '${this.queue}' failed: no attempts left`,
      );
    }

    const released = await stalled()
      .where((job) => job.attempts.lt(this.options.maxAttempts))
      .updateAndCount({
        status: 'PENDING',
        reservedAt: null,
        runAt: new Date(),
        error,
      });
    if (released > 0) {
      logger.warn(
        `${released.toString()} stalled job(s) in queue '${this.queue}' will run again`,
      );
    }

    this.stalledCheckedAt = now;
  }

  /** Whether the job was still this worker's to complete. */
  private async complete(job: QueuedJob<P>): Promise<boolean> {
    const reserved = this.reserved(job);

    const count =
      this.options.retention.completed === 0
        ? await reserved.deleteAndCount()
        : await reserved.updateAndCount({
            status: 'COMPLETED',
            reservedAt: null,
            error: null,
            finishedAt: new Date(),
          });

    return count > 0;
  }

  /** Schedules the next attempt or fails the job; returns as `complete`. */
  private async release(job: QueuedJob<P>, error: unknown): Promise<boolean> {
    const final = job.attempt >= this.options.maxAttempts;

    const count = await this.reserved(job).updateAndCount({
      status: final ? 'FAILED' : 'PENDING',
      reservedAt: null,
      error: storableText(describeError(error).slice(0, MAX_ERROR_LENGTH)),
      runAt: final ? null : this.retryTime(job.attempt),
      finishedAt: final ? new Date() : null,
    });

    return count > 0;
  }

  protected retryTime(attempts: number): Date {
    const delay =
      this.options.retryDelayType === 'exponential'
        ? this.options.retryDelay * Math.pow(2, attempts - 1)
        : this.options.retryDelay;

    return new Date(Date.now() + delay);
  }

  async poll(): Promise<QueuedJob<P> | null> {
    return ormTransaction(async () => {
      const rate = await this.getAvailableRateLimitTokens();
      if (rate && rate.available <= 0) {
        return null;
      }

      const job = await this.jobs('PENDING')
        .select('id', 'name', 'payload', 'attempts', 'runAt')
        .where({ reservedAt: null })
        .where((row) => row.runAt.lte(new Date()))
        .orderBy([
          (row) => row.priority.asc(),
          (row) => row.runAt.asc(),
          (row) => row.createdAt.asc(),
        ])
        .limit(1)
        .forUpdate({ skipLocked: true })
        .first();
      if (!job) {
        return null;
      }

      const attempt = job.attempts + 1;
      await models().Job.where({ id: job.id }).updateAndCount({
        status: 'RUNNING',
        attempts: attempt,
        error: null,
        reservedAt: new Date(),
      });

      if (rate) {
        await models()
          .JobRateLimit.where({ queue: this.queue })
          .updateAndCount({
            tokens: rate.available - 1,
            refilledAt: rate.now,
          });
      }

      return {
        id: job.id,
        name: job.name,
        payload: job.payload as P,
        attempt,
        readyAt: job.runAt ?? undefined,
      };
    });
  }

  private async getAvailableRateLimitTokens(): Promise<{
    available: number;
    now: Date;
  } | null> {
    const limit = this.options.limit;
    if (!limit) {
      return null;
    }

    const now = new Date();

    // Lock row so multiple workers serialize on token consumption. The upsert
    // locks it, too, whether it or another worker creates it.
    const row =
      (await models()
        .JobRateLimit.where({ queue: this.queue })
        .forUpdate()
        .first()) ??
      (await models().JobRateLimit.upsert({
        create: { queue: this.queue, tokens: limit.max, refilledAt: now },
        update: {},
      }));

    const elapsedMs = now.getTime() - row.refilledAt.getTime();
    const refillRate = limit.max / limit.duration; // tokens per ms
    const refillable = Math.floor(row.tokens + elapsedMs * refillRate);
    const available = Math.min(limit.max, refillable);

    return { available, now };
  }

  private assertOpen(): void {
    if (this.closed) {
      throw new Error(`Queue '${this.queue}' is closed`);
    }
  }
}

/** Deletes the finished jobs a filter matches once their retention passed. */
async function pruneFinished(
  matching: ModelFilter<'Job'>,
  retention: { completed: number; failed: number },
): Promise<PrunedJobs> {
  const deleteOlder = (status: 'COMPLETED' | 'FAILED', age: number) =>
    models()
      .Job.where(matching)
      .where({ status })
      .where((job) => job.finishedAt.lt(new Date(Date.now() - age)))
      .deleteAndCount();

  return {
    completed: await deleteOlder('COMPLETED', retention.completed),
    failed: await deleteOlder('FAILED', retention.failed),
  };
}
