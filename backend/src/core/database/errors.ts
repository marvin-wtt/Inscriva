// The database's own error codes (SQLSTATE).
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

/** The database's own error code, which Prisma may put on a wrapped cause. */
function sqlState(error: unknown): string | undefined {
  if (!(error instanceof Error)) {
    return undefined;
  }
  if ('sqlState' in error) {
    return typeof error.sqlState === 'string' ? error.sqlState : undefined;
  }

  return sqlState(error.cause);
}

/** Prisma threw it: from the database, or for a query it refused. */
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
  return sqlState(error) === '23505';
}

/** Another row still refers to this one, or the row referred to is gone. */
export function isForeignKeyViolation(error: unknown): boolean {
  return (
    // `ON DELETE RESTRICT` has a code of its own since PostgreSQL 18.
    ['23001', '23503'].includes(sqlState(error) ?? '')
  );
}

/** The data rejected what the request asked for. */
export function isRejectedByData(error: unknown): boolean {
  // Classes 22 (invalid value) and 23 (violated constraint).
  return /^2[23]/.test(sqlState(error) ?? '');
}

/** Prisma lost or got no connection, or a transaction ran out of time. */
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

  return isInterrupted(error) || TRANSIENT_STATES.has(sqlState(error) ?? '');
}

/** The database rolled the transaction back in favour of a concurrent one. */
export function isTransactionConflict(error: unknown): boolean {
  return CONFLICT_STATES.has(sqlState(error) ?? '');
}
