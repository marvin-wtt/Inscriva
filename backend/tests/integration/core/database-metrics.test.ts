import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { models, ormTransaction } from '#core/database/orm.client';
import { metrics } from '#core/metrics/metrics.registry';
import { PrometheusMetricsBackend } from '#core/metrics/prometheus.backend';

// Through the app's own client: the installed Prisma and PostgreSQL driver.
const METRIC = 'db_client_operation_duration_seconds';

async function counts(): Promise<Record<string, number>> {
  const { body } = await metrics.exposition();
  const result: Record<string, number> = {};
  for (const [, operation, value] of body.matchAll(
    new RegExp(
      `^${METRIC}_count\\{db_operation_name="(\\w+)"\\} (\\d+)$`,
      'gm',
    ),
  )) {
    result[operation] = Number(value);
  }
  return result;
}

const PROBE = 'metrics-probe-queue';

beforeEach(() => {
  metrics.configure(new PrometheusMetricsBackend());
});

afterEach(() => {
  metrics.configure(undefined);
});

describe('database metrics', () => {
  it('records the statement of a write', async () => {
    await models().JobRateLimit.create({
      queue: PROBE,
      tokens: 1,
      refilledAt: new Date(),
    });

    expect(await counts()).toEqual({ INSERT: 1 });
  });

  it('records no BEGIN or ROLLBACK', async () => {
    await ormTransaction(async () => {
      await models().JobRateLimit.first();
      throw new Error('abort');
    }).catch(() => undefined);

    expect(await counts()).toEqual({ SELECT: 1 });
  });

  it('records durations in seconds', async () => {
    await models()
      .JobRateLimit.where((_row, { fns }) =>
        fns.raw`(SELECT TRUE FROM pg_sleep(0.2))`.returns('pg/bool@1'),
      )
      .first();

    const { body } = await metrics.exposition();
    const sum = new RegExp(
      `^${METRIC}_sum\\{db_operation_name="SELECT"\\} ([\\d.]+)$`,
      'm',
    ).exec(body)?.[1];
    expect(Number(sum)).toBeGreaterThanOrEqual(0.2);
    expect(Number(sum)).toBeLessThan(5);
  });

  it('never exposes the SQL or its parameters', async () => {
    await models().JobRateLimit.first({ queue: PROBE });

    const { body } = await metrics.exposition();
    expect(body).not.toContain(PROBE);
    expect(body).not.toContain('job_rate_limits');
  });
});
