import { describe, expect, it } from 'vitest';
import { Writable } from 'node:stream';
import pino from 'pino';
import { contextFields, formatJobTag } from '#core/logger';
import { type JobContext, runWithJobContext } from '#core/context/jobContext';
import { runWithRequestContext } from '#core/context/requestContext';

function createLogger() {
  const entries: Record<string, unknown>[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      entries.push(JSON.parse(chunk.toString()) as Record<string, unknown>);
      callback();
    },
  });

  const logger = pino({ mixin: contextFields }, stream);

  return { logger, entries };
}

const job: JobContext = {
  source: 'queue',
  queue: 'mail',
  name: 'send',
  id: 'job-1',
  attempt: 2,
};

describe('context logging', () => {
  it('stamps the job context onto entries logged inside a job', async () => {
    const { logger, entries } = createLogger();

    await runWithJobContext(job, async () => {
      logger.info('before await');
      await new Promise((resolve) => setTimeout(resolve, 1));
      logger.info('after await');
    });

    expect(entries).toHaveLength(2);
    expect(entries[0]?.job).toEqual(job);
    expect(entries[1]?.job).toEqual(job);
  });

  it('stamps the request id and user onto entries logged inside a request', () => {
    const { logger, entries } = createLogger();

    runWithRequestContext({ requestId: 'req-1', userId: 'user-1' }, () => {
      logger.info('inside');
    });

    expect(entries[0]).toMatchObject({ requestId: 'req-1', userId: 'user-1' });
  });

  it('leaves entries outside a job or request untouched', () => {
    const { logger, entries } = createLogger();

    logger.info('boot');

    expect(entries[0]).not.toHaveProperty('job');
    expect(entries[0]).not.toHaveProperty('requestId');
    expect(entries[0]).not.toHaveProperty('userId');
  });

  it('formats a compact tag per job source', () => {
    expect(formatJobTag(job)).toBe('[job mail/send#job-1 attempt 2]');
    expect(formatJobTag({ source: 'scheduler', name: 'token-cleanup' })).toBe(
      '[cron token-cleanup]',
    );
  });
});
