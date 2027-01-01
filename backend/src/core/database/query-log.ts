import type { SqlMiddleware } from '@prisma/orm-postgres/family-runtime';
import logger from '#core/logger';
import { metrics } from '#core/metrics/metrics.registry';

// Slower queries are logged at `warn` whatever the level.
const SLOW_QUERY_MS = 500;

// OpenTelemetry's database client conventions and buckets.
// The ends of transactions are not among them.
const queryDuration = metrics.histogram<'db_operation_name'>({
  name: 'db.client.operation.duration',
  description:
    'Duration of SQL statements as the app sees them, including the network ' +
    'and the wait for a connection, by statement kind. One Prisma call can be ' +
    'several statements; raw queries count too.',
  unit: 's',
  labels: ['db_operation_name'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 5, 10],
});

const OPERATIONS = new Set(['SELECT', 'INSERT', 'UPDATE', 'DELETE']);

/** The statement's kind, from a fixed set: never the SQL itself. */
function operationName(query: string): string {
  const keyword = (/^\s*(\w+)/.exec(query)?.[1] ?? '').toUpperCase();
  return OPERATIONS.has(keyword) ? keyword : 'other';
}

const statementSql = Symbol('query-log.sql');

/** Without the parameters: those are registrants' data. */
export const queryLog: SqlMiddleware = {
  name: 'query-log',
  familyId: 'sql',
  beforeEncode(plan, ctx) {
    ctx.state(statementSql).sql = plan.sql;
    return Promise.resolve();
  },
  activityEnded(_activity, result, ctx) {
    if (result.kind === 'statement') {
      recordQuery(String(ctx.state(statementSql).sql), result.latencyMs);
    }
    return Promise.resolve();
  },
};

/** Counts a finished statement and logs it, at `warn` when it was slow. */
function recordQuery(query: string, durationMs: number): void {
  if (metrics.enabled) {
    queryDuration.record(durationMs / 1000, {
      db_operation_name: operationName(query),
    });
  }
  const details = { query, durationMs: Math.round(durationMs) };
  const duration = `${details.durationMs.toString()} ms`;
  if (details.durationMs >= SLOW_QUERY_MS) {
    logger.warn(details, `Slow query (${duration})`);
  } else {
    logger.trace(details, `Query (${duration})`);
  }
}
