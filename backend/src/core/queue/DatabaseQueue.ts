import prisma from '#core/database/database.client';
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
import { Prisma } from '#generated/prisma/client.js';
import { isRejectedByData } from '#core/database/errors';
import {
  currentTransaction,
  type PrismaTransaction,
} from '#core/database/transaction';

const MAX_ERROR_LENGTH = 10_000;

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
  public readonly type = 'database';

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
          `Fatal for queue ${this.queue} crashed: ${errorMessage(error)}`,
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
   * Inside `transactional()` the job is part of the transaction: it exists,
   * and can run, only once that commits.
   */
  public async add(name: N, payload: P, options?: JobOptions): Promise<void> {
    this.assertOpen();

    const runAt = options?.delay
      ? new Date(Date.now() + options.delay)
      : new Date();

    await this.db.job.create({
      data: {
        name,
        queue: this.queue,
        status: 'PENDING',
        priority: options?.priority,
        runAt,
        payload,
      },
    });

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

    await this.db.job.createMany({
      data: jobs.map((j) => ({
        name: j.name,
        queue: this.queue,
        status: 'PENDING' as const,
        priority: j.options?.priority,
        runAt: j.options?.delay
          ? new Date(now.getTime() + j.options.delay)
          : now,
        payload: j.payload,
      })),
    });

    this.wake();
  }

  private get db(): PrismaTransaction {
    return currentTransaction() ?? prisma;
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
        await this.checkStalled();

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
          `Worker for queue '${this.queue}' encountered an error: ${errorMessage(error)}`,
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

    const stopRenewing = this.keepReserved(job);
    try {
      let outcome: { error: unknown } | null = null;
      try {
        await this.handler(job);
      } catch (error) {
        outcome = { error };
      }

      // Apart from the handler: a job that ran must not run again only because
      // its outcome could not be saved.
      await this.settle(job, () =>
        outcome ? this.release(job, outcome.error) : this.complete(job),
      );
    } finally {
      stopRenewing();
    }
  }

  /** Renews the job's reservation until the returned function is called. */
  private keepReserved(job: QueuedJob<P>): () => void {
    const timer = setInterval(() => {
      prisma.job
        .updateMany({
          where: this.reservation(job),
          data: { reservedAt: new Date() },
        })
        .catch((error: unknown) => {
          // The next renewal may succeed in time.
          logger.warn(
            `Failed to renew the reservation of job ${job.id} in queue '${this.queue}': ${errorMessage(error)}`,
          );
        });
    }, this.renewInterval);

    return () => {
      clearInterval(timer);
    };
  }

  private get renewInterval(): number {
    return this.options.stalledInterval / 3;
  }

  /** Matches the job only while this worker's attempt holds it. */
  private reservation(job: QueuedJob<P>) {
    return {
      id: job.id,
      queue: this.queue,
      status: 'RUNNING',
      attempts: job.attempt,
    } satisfies Prisma.JobWhereInput;
  }

  /**
   * Saves a job's outcome, trying again until the database takes it. Given up
   * on shutdown, or when the data itself is refused, the job counts as crashed.
   */
  private async settle(
    job: QueuedJob<P>,
    save: () => Promise<boolean>,
  ): Promise<void> {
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
        if (this.closed || isRejectedByData(error)) {
          throw error;
        }
        logger.warn(
          `Failed to save the outcome of job ${job.id} in queue '${this.queue}', trying again: ${errorMessage(error)}`,
        );
      }

      await this.sleep(backoffMs);
      backoffMs = Math.min(this.maxSettleBackoffMs, backoffMs * 2);
    }
  }

  private sleep(ms: number) {
    if (ms <= 0) {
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
    return prisma.job.count({
      where: {
        queue: this.queue,
        status: { in: ['PENDING', 'RUNNING'] },
      },
    });
  }

  public async retryFailed(): Promise<void> {
    const batchSize = 10;
    const now = Date.now();

    const failed = await prisma.job.findMany({
      where: { queue: this.queue, status: 'FAILED' },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    });

    await Promise.all(
      failed.map((job, index) => {
        const delay = Math.floor(index / batchSize) * this.options.retryDelay;
        return prisma.job.update({
          where: { id: job.id },
          data: {
            status: 'PENDING',
            attempts: 0,
            error: null,
            reservedAt: null,
            finishedAt: null,
            runAt: new Date(now + delay),
          },
        });
      }),
    );

    this.wake();
  }

  public async deleteFailed(): Promise<void> {
    await prisma.job.deleteMany({
      where: { queue: this.queue, status: 'FAILED' },
    });
  }

  public async prune(): Promise<PrunedJobs> {
    return pruneFinished({ queue: this.queue }, this.options.retention);
  }

  /**
   * Finished jobs of queue names no running queue owns any more — renamed or
   * removed queues — by the default retention, so their payloads (which can
   * hold registration data) do not stay forever.
   */
  public static async pruneUnregistered(
    registered: string[],
  ): Promise<PrunedJobs> {
    return pruneFinished({ queue: { notIn: registered } }, DEFAULT_RETENTION);
  }

  public async ping(): Promise<void> {
    await prisma.$queryRaw`SELECT 1`;
  }

  public async jobCounts(): Promise<QueueJobCounts> {
    const now = new Date();
    const [active, failed, pending, delayed] = await Promise.all([
      prisma.job.count({ where: { queue: this.queue, status: 'RUNNING' } }),
      prisma.job.count({ where: { queue: this.queue, status: 'FAILED' } }),
      prisma.job.count({
        where: { queue: this.queue, status: 'PENDING', runAt: { lte: now } },
      }),
      prisma.job.count({
        where: { queue: this.queue, status: 'PENDING', runAt: { gt: now } },
      }),
    ]);

    return { active, failed, pending, delayed };
  }

  public async all(status?: JobStatus): Promise<Job<P>[]> {
    const jobs = await prisma.job.findMany({
      where: {
        queue: this.queue,
        status: status === 'DELAYED' ? 'PENDING' : status,
        runAt: status === 'DELAYED' ? { gt: new Date() } : undefined,
      },
      orderBy: { createdAt: 'asc' },
    });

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

  private async checkStalled(): Promise<void> {
    const now = Date.now();
    if (now - this.stalledCheckedAt < this.renewInterval) {
      return;
    }

    await this.handleStalled();
    this.stalledCheckedAt = now;
  }

  /** Puts jobs of crashed workers back, or fails those out of attempts. */
  private async handleStalled(): Promise<void> {
    const stalled = {
      queue: this.queue,
      status: 'RUNNING',
      reservedAt: { lt: new Date(Date.now() - this.options.stalledInterval) },
    } satisfies Prisma.JobWhereInput;
    const now = new Date();
    const error = 'The worker stopped while running the job';

    const failed = await prisma.job.updateMany({
      where: { ...stalled, attempts: { gte: this.options.maxAttempts } },
      data: {
        status: 'FAILED',
        reservedAt: null,
        runAt: null,
        error,
        finishedAt: now,
      },
    });
    if (failed.count > 0) {
      logger.error(
        `${failed.count.toString()} stalled job(s) in queue '${this.queue}' failed: no attempts left`,
      );
    }

    const released = await prisma.job.updateMany({
      where: { ...stalled, attempts: { lt: this.options.maxAttempts } },
      data: { status: 'PENDING', reservedAt: null, runAt: now, error },
    });
    if (released.count > 0) {
      logger.warn(
        `${released.count.toString()} stalled job(s) in queue '${this.queue}' will run again`,
      );
    }
  }

  /** Whether the job was still this worker's to complete. */
  private async complete(job: QueuedJob<P>): Promise<boolean> {
    const where = this.reservation(job);

    const { count } =
      this.options.retention.completed === 0
        ? await prisma.job.deleteMany({ where })
        : await prisma.job.updateMany({
            where,
            data: {
              status: 'COMPLETED',
              reservedAt: null,
              error: null,
              finishedAt: new Date(),
            },
          });

    return count > 0;
  }

  /** Schedules the next attempt or fails the job; returns as `complete`. */
  private async release(job: QueuedJob<P>, error: unknown): Promise<boolean> {
    const final = job.attempt >= this.options.maxAttempts;

    const { count } = await prisma.job.updateMany({
      where: this.reservation(job),
      data: {
        status: final ? 'FAILED' : 'PENDING',
        reservedAt: null,
        error: errorOrNull(error)?.slice(0, MAX_ERROR_LENGTH),
        runAt: final ? null : this.retryTime(job.attempt),
        finishedAt: final ? new Date() : null,
      },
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
    // READ COMMITTED is required: the rate limit check reads before the claim
    // query, so under REPEATABLE READ the `FOR UPDATE` below fails with
    // ER_CHECKREAD (1020) on any job written since that read.
    return prisma.$transaction(
      async (tx) => {
        const rate = await this.getAvailableRateLimitTokens(tx);
        if (rate && rate.available <= 0) {
          return null;
        }

        // The payload is read as text and parsed here: whether a raw query
        // returns a JSON column parsed depends on the driver adapter detecting
        // it, which @prisma/adapter-mariadb 7.10.1 no longer does.
        // See https://github.com/prisma/orm/issues/30818
        const rows = await tx.$queryRaw<
          {
            id: string;
            name: string;
            payload: string;
            attempts: number;
          }[]
        >`
          SELECT id, name, CAST(payload AS CHAR) AS payload, attempts
          FROM jobs
          WHERE status = 'PENDING'
            AND run_at <= NOW(3)
            AND queue = ${this.queue}
            AND reserved_at IS NULL
          ORDER BY priority, run_at, created_at
          LIMIT 1
          FOR UPDATE
          SKIP LOCKED
        `;

        if (rows.length === 0) {
          return null;
        }

        const job = rows[0];

        const { runAt } = await tx.job.update({
          where: { id: job.id },
          data: {
            status: 'RUNNING',
            attempts: { increment: 1 },
            error: null,
            reservedAt: new Date(),
          },
          select: { runAt: true },
        });

        if (rate) {
          await tx.jobRateLimit.update({
            where: { queue: this.queue },
            data: {
              tokens: rate.available - 1,
              refilledAt: rate.now,
            },
          });
        }

        return {
          id: job.id,
          name: job.name,
          payload: JSON.parse(job.payload) as P,
          attempt: job.attempts + 1,
          readyAt: runAt ?? undefined,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  private async getAvailableRateLimitTokens(
    tx: PrismaTransaction,
  ): Promise<{ available: number; now: Date } | null> {
    const limit = this.options.limit;
    if (!limit) {
      return null;
    }

    const now = new Date();

    // Ensure row exists
    await tx.jobRateLimit.upsert({
      where: { queue: this.queue },
      create: { queue: this.queue, tokens: limit.max, refilledAt: now },
      update: {},
    });

    // Lock row so multiple workers serialize on token consumption
    const rows = await tx.$queryRaw<{ tokens: number; refilled_at: Date }[]>`
      SELECT tokens, refilled_at
      FROM job_rate_limits
      WHERE queue = ${this.queue}
        FOR UPDATE
    `;

    if (rows.length === 0) {
      return null;
    }

    const { tokens, refilled_at: lastRefill } = rows[0];
    const elapsedMs = now.getTime() - lastRefill.getTime();
    const refillRate = limit.max / limit.duration; // tokens per ms
    const refillable = Math.floor(tokens + elapsedMs * refillRate);
    const available = Math.min(limit.max, refillable);

    return { available, now };
  }

  private assertOpen(): void {
    if (this.closed) {
      throw new Error(`Queue '${this.queue}' is closed`);
    }
  }
}

function errorMessage(e: unknown): string {
  if (e instanceof Error) {
    return e.message;
  }

  if (typeof e === 'string') {
    return e;
  }

  try {
    return JSON.stringify(e);
  } catch {
    return String(e);
  }
}

function errorOrNull(error: unknown): string | null {
  if (error == null) {
    return null;
  }

  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === 'string') {
    return error;
  }

  try {
    return JSON.stringify(error);
  } catch {
    return 'Error object could not be serialized';
  }
}

/** Deletes the finished jobs a filter matches once their retention passed. */
async function pruneFinished(
  where: Prisma.JobWhereInput,
  retention: { completed: number; failed: number },
): Promise<PrunedJobs> {
  const deleteOlder = async (
    status: 'COMPLETED' | 'FAILED',
    age: number,
  ): Promise<number> => {
    const { count } = await prisma.job.deleteMany({
      where: {
        ...where,
        status,
        finishedAt: { lt: new Date(Date.now() - age) },
      },
    });
    return count;
  };

  return {
    completed: await deleteOlder('COMPLETED', retention.completed),
    failed: await deleteOlder('FAILED', retention.failed),
  };
}
