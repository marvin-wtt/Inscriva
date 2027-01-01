import { Client } from 'pg';
import { describe, expect, it } from 'vitest';
import { models } from '#core/database/orm.client';

describe('database', () => {
  // PostgreSQL creates none for a foreign key; without one, deleting the
  // parent scans the whole table.
  it('has an index for every foreign key', async () => {
    const database = new Client({ connectionString: process.env.DATABASE_URL });
    await database.connect();
    const { rows: missing } = await database.query<{ name: string }>(`
      SELECT c.conname AS name
      FROM pg_constraint c
      WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace
        AND NOT EXISTS (
          SELECT 1 FROM pg_index i
          WHERE i.indrelid = c.conrelid AND i.indkey[0] = c.conkey[1]
        )`);
    await database.end();

    expect(missing).toEqual([]);
  });

  it('sets a lock timeout and UTC on its connections', async () => {
    await models().JobRateLimit.create({
      queue: 'lock-timeout',
      tokens: 1,
      refilledAt: new Date(),
    });
    // Through the app's own client, whose connections set it.
    const row = await models()
      .JobRateLimit.where((_row, { fns }) =>
        fns.raw`current_setting('lock_timeout') = '10s' AND current_setting('TimeZone') = 'UTC'`.returns(
          'pg/bool@1',
        ),
      )
      .aggregate((rows) => ({ count: rows.count() }));

    expect(row).toEqual({ count: 1 });
  });
});
