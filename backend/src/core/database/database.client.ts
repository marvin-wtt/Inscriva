import { PrismaClient } from '#generated/prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import logger from '#core/logger';
import config from '#config';

// Slower queries are logged at `warn` whatever the level.
const SLOW_QUERY_MS = 500;

function createClient(): PrismaClient {
  const adapter = new PrismaMariaDb(config.database.url);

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
  // The mariadb driver adapter connects lazily, so `$connect()` resolves even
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
