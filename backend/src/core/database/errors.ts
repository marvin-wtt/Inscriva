import { Prisma } from '#generated/prisma/client.js';

/** An update or delete found no row matching its `where`. */
export function isRecordNotFound(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2025'
  );
}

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

/** The database's own error code (SQLSTATE), which the driver adapter keeps in `meta`. */
function sqlState(
  error: Prisma.PrismaClientKnownRequestError,
): string | undefined {
  const adapterError = error.meta?.driverAdapterError as
    { cause?: { originalCode?: unknown } } | undefined;
  const code = adapterError?.cause?.originalCode;

  return typeof code === 'string' ? code : undefined;
}

/** The data rejected what the request asked for. */
export function isRejectedByData(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    REQUEST_CODES.has(error.code)
  );
}

/** The database was unavailable or overloaded; trying again can succeed. */
export function isTransientDatabaseError(error: unknown): boolean {
  if (error instanceof Error && error.message === POOL_TIMEOUT_MESSAGE) {
    return true;
  }

  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (TRANSIENT_CODES.has(error.code) ||
      TRANSIENT_STATES.has(sqlState(error) ?? ''))
  );
}

/** The database rolled the transaction back in favour of a concurrent one. */
export function isTransactionConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === 'P2034' || CONFLICT_STATES.has(sqlState(error) ?? ''))
  );
}
