import { Prisma } from '#generated/prisma/client.js';

// Codes a request can cause itself: values or references the data rejects.
const REQUEST_CODES = new Set([
  'P2000', // value too long
  'P2002', // unique constraint
  'P2003', // foreign key constraint
  'P2007', // invalid value
  'P2011', // null constraint
  'P2014', // required relation
  'P2015', // related record not found
  'P2018', // connected records not found
  'P2020', // value out of range
  'P2025', // record not found
]);

// Codes of an unavailable or overloaded database: the same request can
// succeed a moment later.
const TRANSIENT_CODES = new Set([
  'P1001', // unreachable
  'P1002', // unreachable in time
  'P1008', // operation timed out
  'P1017', // connection closed
  'P2024', // no pool connection in time
  'P2028', // transaction not started or finished in time
  'P2034', // deadlock or write conflict
  'P2037', // too many connections
]);

// SQLSTATEs Prisma has no code for, or hides behind a raw query's.
const CONFLICT_STATES = new Set([
  '40001', // serialization failure
  '40P01', // deadlock
]);
const TRANSIENT_STATES = new Set([
  ...CONFLICT_STATES,
  '53300', // too many connections
  '55P03', // lock not available in time
  '57P01', // server shutting down
  '57P03', // server starting up
]);

// The driver's pool gave no connection in time. Prisma passes its plain error on.
const POOL_TIMEOUT_MESSAGE = 'timeout exceeded when trying to connect';

/** The database's own error code (SQLSTATE), from either Prisma version. */
function sqlState(error: unknown): string | undefined {
  if (!(error instanceof Error)) {
    return undefined;
  }
  // Prisma 8 puts it on the error, or on the cause of one it wraps.
  if ('sqlState' in error) {
    return typeof error.sqlState === 'string' ? error.sqlState : undefined;
  }
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return sqlState(error.cause);
  }

  // Prisma 7's driver adapter keeps it in `meta`.
  const adapterError = error.meta?.driverAdapterError as
    { cause?: { originalCode?: unknown } } | undefined;
  const code = adapterError?.cause?.originalCode;

  return typeof code === 'string' ? code : undefined;
}

/** Prisma 8 threw it: from the database, or for a query it refused. */
export function isOrmError(error: unknown): boolean {
  return (
    error instanceof Error &&
    ('sqlState' in error ||
      ('code' in error &&
        /^(CONTRACT|DRIVER|ORM|PLAN|RUNTIME)\./.test(String(error.code))))
  );
}

/** The row exists already: it broke a unique constraint. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    (error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002') ||
    sqlState(error) === '23505'
  );
}

/** Another row still refers to this one, or the row referred to is gone. */
export function isForeignKeyViolation(error: unknown): boolean {
  return (
    (error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2003') ||
    // `ON DELETE RESTRICT` has a code of its own since PostgreSQL 18.
    ['23001', '23503'].includes(sqlState(error) ?? '')
  );
}

/** The data rejected what the request asked for. */
export function isRejectedByData(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return REQUEST_CODES.has(error.code);
  }

  // Classes 22 (invalid value) and 23 (violated constraint).
  return /^2[23]/.test(sqlState(error) ?? '');
}

/** Prisma 8 lost or got no connection, or a transaction ran out of time. */
function isInterrupted(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  return (
    ('kind' in error && error.kind === 'sql_connection') ||
    ('code' in error && error.code === 'RUNTIME.TRANSACTION_TIMEOUT') ||
    isInterrupted(error.cause)
  );
}

/** The database was unavailable or overloaded; trying again can succeed. */
export function isTransientDatabaseError(error: unknown): boolean {
  if (error instanceof Error && error.message === POOL_TIMEOUT_MESSAGE) {
    return true;
  }

  return (
    isInterrupted(error) ||
    (error instanceof Prisma.PrismaClientKnownRequestError &&
      TRANSIENT_CODES.has(error.code)) ||
    TRANSIENT_STATES.has(sqlState(error) ?? '')
  );
}

/** The database rolled the transaction back in favour of a concurrent one. */
export function isTransactionConflict(error: unknown): boolean {
  return (
    (error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2034') ||
    CONFLICT_STATES.has(sqlState(error) ?? '')
  );
}
