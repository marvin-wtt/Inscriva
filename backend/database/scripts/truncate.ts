import { pathToFileURL } from 'node:url';
import { config } from 'dotenv';
import { DatabaseError, Pool } from 'pg';
import { databaseUrl } from './database-url.js';

const DEADLOCK = '40P01';

let pool: Pool | undefined;
let tables: string | undefined;

async function tableList(client: Pool): Promise<string> {
  const { rows } = await client.query<{ list: string | null }>(`
    SELECT string_agg(format('%I.%I', schemaname, tablename), ', ') AS list
    FROM pg_tables
    WHERE schemaname = 'public'
  `);

  return rows[0]?.list ?? '';
}

/**
 * Empties every table in one TRUNCATE, which satisfies the foreign keys. A
 * running app can hold the same tables in another order (e.g. a queue poll),
 * so a deadlock is retried rather than failing the reset.
 */
export async function truncateTables(): Promise<void> {
  pool ??= new Pool({
    connectionString: databaseUrl(),
    // Lets a script end without closing the pool.
    allowExitOnIdle: true,
  });
  tables ??= await tableList(pool);
  if (tables === '') return;

  for (let attempt = 1; ; attempt++) {
    try {
      await pool.query(`TRUNCATE TABLE ${tables} RESTRICT`);
      return;
    } catch (error) {
      const deadlock =
        error instanceof DatabaseError && error.code === DEADLOCK;
      if (!deadlock || attempt >= 5) throw error;
      await new Promise((resolve) => setTimeout(resolve, 50 * attempt));
    }
  }
}

const isMainModule =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  config({ quiet: true });
  await truncateTables();
}
