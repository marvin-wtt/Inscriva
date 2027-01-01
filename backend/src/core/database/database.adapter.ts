import { PrismaPg } from '@prisma/adapter-pg';

interface PgAdapterOptions {
  /** How long to wait for a free connection, and for a lock. Default: forever. */
  waitTimeoutMs?: number;
}

/**
 * The columns are `timestamp` without a time zone holding UTC. Pinning the
 * session to UTC keeps `CURRENT_TIMESTAMP` defaults and comparisons with
 * `now()` correct whatever the server's `TimeZone` is.
 */
export function createPgAdapter(
  connectionString: string,
  { waitTimeoutMs = 0 }: PgAdapterOptions = {},
): PrismaPg {
  return new PrismaPg({
    connectionString,
    connectionTimeoutMillis: waitTimeoutMs,
    options: `-c TimeZone=UTC -c lock_timeout=${waitTimeoutMs.toString()}`,
  });
}
