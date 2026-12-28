import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma, type PrismaClient } from '#generated/prisma/client';
import {
  type PrismaTransaction,
  transactional,
} from '#core/database/transaction';
import type { QueuedJob } from '#core/queue/Queue';
import { DatabaseQueue } from '#core/queue/DatabaseQueue';

const job = vi.hoisted(() => ({
  create: vi.fn(),
  updateMany: vi.fn(),
  deleteMany: vi.fn(),
}));

vi.mock('#core/database/database.client', () => ({ default: { job } }));
vi.mock('#core/logger', () => ({
  default: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

const STALLED_INTERVAL = 30_000;

const claimed: QueuedJob<null> = {
  id: 'job-1',
  name: 'test',
  payload: null,
  attempt: 2,
};
const reservation = {
  id: 'job-1',
  queue: 'test',
  status: 'RUNNING',
  attempts: 2,
};

let queue: DatabaseQueue<null, void, string>;

/** Hands out the job once, then an empty queue. */
function createQueue() {
  queue = new DatabaseQueue('test', { stalledInterval: STALLED_INTERVAL });
  return vi
    .spyOn(queue, 'poll')
    .mockResolvedValue(null)
    .mockResolvedValueOnce(claimed);
}

/** The writes to the claimed job, leaving out the search for stalled ones. */
const writes = () =>
  job.updateMany.mock.calls
    .map(([args]) => args as { where: { id?: string }; data: object })
    .filter(({ where }) => where.id === claimed.id);

const outcomes = () => writes().filter(({ data }) => 'status' in data);

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  job.updateMany.mockResolvedValue({ count: 1 });
});

afterEach(async () => {
  await queue.close();
  vi.useRealTimers();
});

describe('DatabaseQueue', () => {
  it('should renew the reservation only while the job runs', async () => {
    createQueue();
    queue.process(
      () => new Promise((resolve) => setTimeout(resolve, 2 * STALLED_INTERVAL)),
    );

    await vi.advanceTimersByTimeAsync(2 * STALLED_INTERVAL - 1);

    const renewals = writes();
    expect(renewals).toHaveLength(5);
    for (const { where, data } of renewals) {
      expect(where).toEqual(reservation);
      expect(data).toEqual({ reservedAt: expect.any(Date) });
    }

    await vi.advanceTimersByTimeAsync(2 * STALLED_INTERVAL);
    expect(outcomes()).toHaveLength(1);
    expect(writes()).toHaveLength(6);
  });

  it('should save the outcome again instead of running the job again', async () => {
    createQueue();
    const handler = vi.fn(() => Promise.resolve());
    let failures = 3;
    job.updateMany.mockImplementation(({ data }: { data: object }) =>
      'status' in data && failures-- > 0
        ? Promise.reject(new Error('Connection lost'))
        : Promise.resolve({ count: 1 }),
    );
    // It writes too, and would use up the failures.
    vi.spyOn(
      queue as unknown as { handleStalled: () => Promise<void> },
      'handleStalled',
    ).mockResolvedValue();
    queue.process(handler);

    await vi.advanceTimersByTimeAsync(10_000);

    expect(handler).toHaveBeenCalledOnce();
    expect(outcomes()).toHaveLength(4);
    for (const { where, data } of outcomes()) {
      expect(where).toEqual(reservation);
      expect(data).toMatchObject({ status: 'COMPLETED' });
    }
  });

  it('should not try forever to save an outcome the data refuses', async () => {
    const poll = createQueue();
    job.updateMany.mockImplementation(({ where }: { where: object }) =>
      'id' in where
        ? Promise.reject(
            new Prisma.PrismaClientKnownRequestError('Too long', {
              code: 'P2000',
              clientVersion: 'test',
            }),
          )
        : Promise.resolve({ count: 0 }),
    );
    queue.process(() => Promise.reject(new Error('boom')));

    await vi.advanceTimersByTimeAsync(5_000);

    expect(outcomes()).toHaveLength(1);
    expect(poll.mock.calls.length).toBeGreaterThan(1);
  });

  it('should stop saving the outcome when the queue closes', async () => {
    createQueue();
    queue.process(() => Promise.resolve());
    job.updateMany.mockRejectedValue(new Error('Connection lost'));
    vi.spyOn(
      queue as unknown as { handleStalled: () => Promise<void> },
      'handleStalled',
    ).mockResolvedValue();
    await vi.advanceTimersByTimeAsync(1_000);

    const closed = queue.close();
    await vi.advanceTimersByTimeAsync(30_000);

    await expect(closed).resolves.toBeUndefined();
  });

  it.each([
    { attempt: 2, status: 'PENDING' },
    { attempt: 5, status: 'FAILED' },
  ])(
    'should mark a job failing on attempt $attempt of 5 as $status',
    async ({ attempt, status }) => {
      createQueue()
        .mockReset()
        .mockResolvedValueOnce({ ...claimed, attempt });
      queue.process(() => Promise.reject(new Error('boom')));

      await vi.advanceTimersByTimeAsync(100);

      expect(outcomes()).toEqual([
        {
          where: { ...reservation, attempts: attempt },
          data: expect.objectContaining({ status, error: 'boom' }),
        },
      ]);
    },
  );

  it('should not start a second worker when resumed during a job', async () => {
    const poll = createQueue();
    poll.mockResolvedValueOnce({ ...claimed, id: 'job-2' });
    let running = 0;
    let most = 0;
    queue.process(async () => {
      most = Math.max(most, ++running);
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      running--;
    });

    await vi.advanceTimersByTimeAsync(100);
    queue.pause();
    queue.resume();
    await vi.advanceTimersByTimeAsync(500);

    expect(poll).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(most).toBe(1);
  });

  it('should add a job in the open transaction', async () => {
    createQueue();
    const tx = { job: { create: vi.fn() } };
    const client = {
      $transaction: (fn: (tx: PrismaTransaction) => Promise<void>) =>
        fn(tx as unknown as PrismaTransaction),
    } as unknown as PrismaClient;

    await transactional(client, () => queue.add('test', null));
    expect(tx.job.create).toHaveBeenCalledOnce();
    expect(job.create).not.toHaveBeenCalled();

    await queue.add('test', null);
    expect(job.create).toHaveBeenCalledOnce();
  });
});
