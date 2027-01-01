import { PrismaClient } from '#generated/prisma/client';
import { createPgAdapter } from '#core/database/database.adapter';
import logger from '#core/logger';
import config from '#config';
import { metrics } from '#core/metrics/metrics.registry';

// A request that can't get a connection or a lock fails with a 503 instead of
// hanging. The tools in prisma/ keep waiting.
const WAIT_TIMEOUT_MS = 10_000;

// Slower queries are logged at `warn` whatever the level.
const SLOW_QUERY_MS = 500;

// OpenTelemetry's database client conventions and buckets.
// Every statement Prisma sends emits one `query` event with its own duration.
// BEGIN is never emitted; the end of a transaction is, as a comment:
// `-- Implicit "COMMIT" query via underlying driver`.
const queryDuration = metrics.histogram<'db_operation_name'>({
  name: 'db.client.operation.duration',
  description:
    'Duration of SQL statements as the app sees them, network included, by ' +
    'statement kind. One Prisma call can be several statements (a create ' +
    'is INSERT, SELECT and COMMIT); raw queries count too.',
  unit: 's',
  labels: ['db_operation_name'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 5, 10],
});

const OPERATIONS = new Set([
  'SELECT',
  'INSERT',
  'UPDATE',
  'DELETE',
  'COMMIT',
  'ROLLBACK',
]);

/** The statement's kind, from a fixed set: never the SQL itself. */
function operationName(query: string): string {
  const keyword = (
    /^\s*(\w+)/.exec(query)?.[1] ??
    /^-- Implicit "(\w+)"/.exec(query)?.[1] ??
    ''
  ).toUpperCase();
  return OPERATIONS.has(keyword) ? keyword : 'other';
}

function createClient(): PrismaClient {
  const adapter = createPgAdapter(config.database.url, {
    waitTimeoutMs: WAIT_TIMEOUT_MS,
  });

  // Prisma's own output goes through the logger, so it carries the request
  // and job context. Queries are logged without their params: those are
  // registrants' data.
  const client = new PrismaClient({
    adapter,
    log: [
      { emit: 'event', level: 'query' },
      { emit: 'event', level: 'info' },
      { emit: 'event', level: 'warn' },
      { emit: 'event', level: 'error' },
    ],
  });

  client.$on('query', ({ query, duration }) => {
    if (metrics.enabled) {
      queryDuration.record(duration / 1000, {
        db_operation_name: operationName(query),
      });
    }
    const durationMs = Math.round(duration);
    if (durationMs >= SLOW_QUERY_MS) {
      logger.warn(
        { query, durationMs },
        `Slow query (${durationMs.toString()} ms)`,
      );
    } else {
      logger.trace(
        { query, durationMs },
        `Query (${durationMs.toString()} ms)`,
      );
    }
  });
  client.$on('info', ({ message }) => {
    logger.debug(`Prisma: ${message}`);
  });
  client.$on('warn', ({ message }) => {
    logger.warn(`Prisma: ${message}`);
  });
  // `warn`, not `error`: a failed query also throws to its caller, which
  // decides whether it is a fault (a unique violation often is not), and the
  // error middleware logs and reports it there.
  client.$on('error', ({ message }) => {
    logger.warn(`Prisma: ${message}`);
  });

  return client;
}

const prisma: PrismaClient = createClient();

export async function verifyDatabaseConnection() {
  // The pg driver adapter connects lazily, so `$connect()` resolves even
  // when the database is unreachable. Run a real query to fail fast at startup.
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : String(cause);
    throw new Error(
      `Failed to connect to the SQL database. Verify that the database is ` +
        `running and that DATABASE_URL points to it. Underlying error: ${reason}`,
      { cause },
    );
  }

  logger.info('Connected to SQL Database');
}

export async function disconnectDatabase() {
  await prisma.$disconnect();
}

export default prisma;
