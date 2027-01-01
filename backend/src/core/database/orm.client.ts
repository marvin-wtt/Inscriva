import { AsyncLocalStorage } from 'node:async_hooks';
import postgres, { type IsolationLevel } from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { SqlMiddleware } from '@prisma/orm-postgres/family-runtime';
import { createPgPool } from '@prisma/orm-target-postgres/driver/runtime';
import type {
  Condition as OrmCondition,
  ModelAccessor,
  ModelCallbackTools,
} from '@prisma/orm-postgres/orm-client';
import type { Contract } from '#generated/database/contract';
import contractJson from '#generated/database/contract.json' with { type: 'json' };
import { typedJsonRuntime } from '#core/database/typed-json';
import { retryConflicts } from '#core/database/transaction';
import { queryLog } from '#core/database/query-log';
import logger from '#core/logger';
import config from '#config';

// A request that can't get a connection or a lock fails with a 503 instead of
// hanging.
const WAIT_TIMEOUT_MS = 10_000;

const TRANSACTION_TIMEOUT_MS = 5_000;

interface OpenTransaction {
  tx: OrmTransaction;
  /** A statement failed, so PostgreSQL can only roll back. */
  aborted: boolean;
}

const storage = new AsyncLocalStorage<OpenTransaction>();

const abortWatch: SqlMiddleware = {
  name: 'abort-watch',
  familyId: 'sql',
  activityEnded(_activity, result) {
    const open = storage.getStore();
    if (open && result.kind === 'statement' && result.outcome === 'failed') {
      open.aborted = true;
    }
    return Promise.resolve();
  },
};

// Prisma's own, so the settings are added to any in the URL instead of lost to
// them. It needs `DateStyle`, and would set it again after each transaction.
const pool = createPgPool(
  {
    connectionString: config.database.url,
    connectionTimeoutMillis: WAIT_TIMEOUT_MS,
  },
  {
    DateStyle: 'ISO',
    TimeZone: 'UTC',
    lock_timeout: WAIT_TIMEOUT_MS.toString(),
  },
);

// An idle connection the server closed: the pool opens a new one when needed.
// Without a listener the error would end the process.
pool.on('error', (error) => {
  logger.warn({ err: error }, 'Lost an idle database connection');
});

const orm = postgres({
  contract: contractFromJson<Contract>(contractJson),
  pg: pool,
  extensions: [typedJsonRuntime],
  middleware: [queryLog, abortWatch],
  log: {
    info: (event) => {
      logger.debug(event);
    },
    warn: (event) => {
      logger.warn(event);
    },
    error: (event) => {
      logger.warn(event);
    },
  },
  transactionOptions: { timeout: TRANSACTION_TIMEOUT_MS },
});

export type OrmTransaction = Parameters<
  Parameters<typeof orm.transaction>[0]
>[0];

type ModelName = Extract<keyof OrmTransaction['orm']['public'], string>;

/** What a condition written outside its query gets: the row of the model. */
export type ModelRow<M extends ModelName> = ModelAccessor<
  Contract,
  M,
  'public'
>;

/** What `and`, `or` and the comparisons of a row give. */
export type Condition = OrmCondition<Contract>;

/** A condition written outside its query, for `where`. */
export type ModelFilter<M extends ModelName> = (
  row: ModelRow<M>,
  tools: ModelCallbackTools<Contract, M, 'public'>,
) => Condition;

/** The models, in the caller's open transaction if there is one. */
export function models(): OrmTransaction['orm']['public'] {
  return (storage.getStore()?.tx ?? orm).orm.public;
}

interface OrmTransactionOptions {
  isolationLevel?: (typeof IsolationLevel)[keyof typeof IsolationLevel];
  /** How long it may run. Default: `TRANSACTION_TIMEOUT_MS`. */
  timeout?: number;
  /**
   * Runs the transaction again when the database rolled it back for a
   * concurrent one. Only for an `fn` whose every effect is in the database,
   * since it may run several times.
   */
  retryOnConflict?: boolean;
}

/**
 * Runs `fn` in a transaction that everything it calls joins through `models()`.
 * Inside an open transaction it joins that one, and `options` are ignored.
 * Await the queries one by one: a transaction has a single connection.
 *
 * A failed statement ends the transaction for PostgreSQL, so catch database
 * errors outside of it: if `fn` swallows one, this throws.
 */
export async function ormTransaction<T>(
  fn: () => Promise<T>,
  { retryOnConflict = false, ...options }: OrmTransactionOptions = {},
): Promise<T> {
  if (storage.getStore()) {
    return fn();
  }

  const run = () =>
    orm.transaction(async (tx) => {
      const open: OpenTransaction = { tx, aborted: false };
      const result = await storage.run(open, fn);
      if (open.aborted) {
        // The commit would silently roll back instead.
        throw new Error('A failed statement was ignored in a transaction');
      }
      return result;
    }, options);

  return retryOnConflict ? retryConflicts(run) : run();
}

/** Fails when the database can't be reached. */
export async function pingDatabase(): Promise<void> {
  await pool.query('SELECT 1');
}

/** The pool connects lazily, so ask the database something to fail at startup. */
export async function verifyDatabaseConnection(): Promise<void> {
  try {
    await pingDatabase();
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

export async function disconnectDatabase(): Promise<void> {
  await orm.close();
  // Prisma leaves a pool it was given open.
  await pool.end();
}
