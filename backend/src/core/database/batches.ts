/** What `batchesById` asks of each read: `limit` rows after the id `after`. */
export interface IdPage {
  after: string | undefined;
  limit: number;
}

/**
 * Reads a table in batches, bounded in memory overall. `read` orders by id.
 * Empty batches are never yielded.
 */
export async function* batchesById<T extends { id: string }>(
  read: (page: IdPage) => PromiseLike<T[]>,
  limit: number,
): AsyncGenerator<T[]> {
  let after: string | undefined;
  let batch: T[];

  do {
    batch = await read({ after, limit });
    if (batch.length > 0) {
      yield batch;
    }
    after = batch.at(-1)?.id;
  } while (batch.length === limit);
}

// PostgreSQL takes 65,535 parameters per statement, one for each value.
const STATEMENT_BATCH_SIZE = 1000;

/** For a transaction that inserts `inBatches`: thousands of rows take a while. */
export const INSERT_BATCHES_TIMEOUT_MS = 60_000;

/** The items in parts, by default small enough for one statement each. */
export function inBatches<T>(items: T[], size = STATEMENT_BATCH_SIZE): T[][] {
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    batches.push(items.slice(i, i + size));
  }

  return batches;
}
