import type { PrismaTransaction } from '#core/database/transaction';

/**
 * Lets one transaction at a time past this point for `key`; the others wait
 * until it ends, and their next read sees what it wrote.
 *
 * Needed wherever rows are deleted and inserted anew: Postgres has no gap
 * locks, so a delete that waited for a concurrent one does not see the rows
 * that one inserted, and both sets would stay.
 */
export async function lockUntilCommit(
  tx: PrismaTransaction,
  key: string,
): Promise<void> {
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${key}))`;
}
