import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import prisma from '#core/database/database.client';
import { metrics } from '#core/metrics/metrics.registry';
import { PrometheusMetricsBackend } from '#core/metrics/prometheus.backend';

// Through the app's own client: the installed Prisma and MariaDB adapter.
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
  it('records each statement of a write, including its implicit commit', async () => {
    await prisma.jobRateLimit.create({
      data: { queue: PROBE, tokens: 1, refilledAt: new Date() },
    });

    // MariaDB has no RETURNING: Prisma reads the row back.
    expect(await counts()).toEqual({ INSERT: 1, SELECT: 1, COMMIT: 1 });
  });

  it('records a rolled back transaction, but no BEGIN', async () => {
    await prisma
      .$transaction(async (tx) => {
        await tx.jobRateLimit.findFirst();
        throw new Error('abort');
      })
      .catch(() => undefined);

    expect(await counts()).toEqual({ SELECT: 1, ROLLBACK: 1 });
  });

  it('records durations in seconds', async () => {
    await prisma.$queryRaw`SELECT SLEEP(0.2)`;

    const { body } = await metrics.exposition();
    const sum = new RegExp(
      `^${METRIC}_sum\\{db_operation_name="SELECT"\\} ([\\d.]+)$`,
      'm',
    ).exec(body)?.[1];
    expect(Number(sum)).toBeGreaterThanOrEqual(0.2);
    expect(Number(sum)).toBeLessThan(5);
  });

  it('never exposes the SQL or its parameters', async () => {
    await prisma.jobRateLimit.findFirst({ where: { queue: PROBE } });

    const { body } = await metrics.exposition();
    expect(body).not.toContain(PROBE);
    expect(body).not.toContain('job_rate_limits');
  });
});
