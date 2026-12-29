import { describe, expect, it } from 'vitest';
import prisma from '#core/database/database.client';

describe('database', () => {
  // PostgreSQL creates none for a foreign key; without one, deleting the
  // parent scans the whole table.
  it('has an index for every foreign key', async () => {
    const missing = await prisma.$queryRaw<{ name: string }[]>`
      SELECT c.conname AS name
      FROM pg_constraint c
      WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace
        AND NOT EXISTS (
          SELECT 1 FROM pg_index i
          WHERE i.indrelid = c.conrelid AND i.indkey[0] = c.conkey[1]
        )`;

    expect(missing).toEqual([]);
  });

  it('gives up waiting for a lock', async () => {
    const rows = await prisma.$queryRaw`SHOW lock_timeout`;

    expect(rows).toEqual([{ lock_timeout: '10s' }]);
  });
});
