import { pathToFileURL } from 'node:url';
import * as mariadb from 'mariadb';
import { Client } from 'pg';
import { config } from 'dotenv';

/**
 * Copies every row of a MySQL / MariaDB database of the last 1.x release into the
 * Postgres database in DATABASE_URL, once, when moving an install over.
 *
 *   MYSQL_URL=mysql://user:password@host:3306/database \
 *     tsx database/scripts/import-mysql.ts [--dry-run]
 *
 * The target must be migrated (`npm run db:migrate`) and empty. Everything
 * runs in one Postgres transaction, so a failed import leaves it empty;
 * `--dry-run` does the whole import and then rolls it back. The source is
 * only read, from one consistent snapshot. Steps: see docs/src/self-hosting/postgres.md.
 */

/** The last schema migration of 1.x: a new one there has to be added here. */
const SOURCE_SCHEMA_MIGRATION = '20261224120000_payment_requests';

/** The data migrations of 1.x: the source must have run each. */
const SOURCE_DATA_MIGRATIONS = [
  '20260121175357_update_message_templates_add_country_column',
  '20260124022616_update_registrations_replace_waitinglist_with_status',
  '20260614000000_replace_permission_leave_renderer',
  '20260710220000_backfill_camp_completed_html_default',
  '20260823120100_add_registration_changes_token_to_templates',
  '20260824120000_rename_camp_tables_to_event',
  '20260927120000_chore_planner_rework',
  '20260928120000_add_event_logo_to_forms',
  '20261015120000_event_text_locale_keys',
  '20261108110000_price_based_complete_text',
  '20261112120000_add_finances',
  '20261120120000_newsletter_consent_purpose',
  '20261123120000_organization_draft_status',
  '20261125120000_add_incomes',
  '20261201120000_translatable_default_key',
  '20261208130000_merge_privacy_categories',
  '20261209130000_waiting_list_variable',
  '20261210130000_no_random_choice_order',
  '20261216120000_auth_security',
  '20261220210000_add_legal_agreements',
  '20261223120000_message_template_choice_lists',
  '20261224120000_internal_fields',
  '20261224120000_payment_requests',
];

/** Migration bookkeeping: each database keeps its own. */
const SKIPPED_TABLES = new Set(['_prisma_migrations', '_data_migrations']);

/**
 * The running app fills these by itself, in maintenance mode too. What it wrote
 * is replaced by the source's rows.
 */
const SELF_FILLED_TABLES = ['job_rate_limits', 'scheduled_job_runs'];

/**
 * Addresses the app looks people up by. MySQL compared them ignoring case,
 * Postgres doesn't, and the app now stores them lowercased.
 */
const EMAIL_COLUMNS = [
  ['users', 'email'],
  ['event_manager_invitations', 'email'],
  ['organization_invitations', 'email'],
  ['newsletter_subscribers', 'email'],
  // The new address of a pending email change.
  ['tokens', 'email'],
] as const;

/**
 * Country codes naming an event's groups, compared like the addresses above.
 * Older events and templates can hold them in capitals.
 */
const GROUP_COLUMNS = [
  ['registrations', 'group'],
  ['message_templates', 'group'],
  ['event_notes', 'group'],
  ['files', 'group'],
  ['finance_fee_funds', 'group'],
] as const;

/** Values of an event per group: an object keyed by code, or a bare value. */
const PER_GROUP_COLUMNS = [
  'organizer',
  'contact_email',
  'max_participants',
  'price',
] as const;

// Postgres takes at most 65535 parameters per statement.
const MAX_PARAMETERS = 30_000;
const MAX_BATCH_ROWS = 500;

const UNIQUE_VIOLATION = '23505';

interface Column {
  name: string;
  /** As SQL: `character(26)`, `jsonb`, `"RegistrationStatus"`. */
  type: string;
  typname: string;
}

function quote(identifier: string): string {
  return `"${identifier.replace(/"/g, '""')}"`;
}

function parseArgs(argv: string[]): { dryRun: boolean } {
  let dryRun = false;
  for (const arg of argv) {
    if (arg === '--dry-run') {
      dryRun = true;
    } else {
      throw new Error(`Unknown option "${arg}"`);
    }
  }

  return { dryRun };
}

/**
 * The connector's URL for MYSQL_URL. Options in it, such as `ssl`, are kept:
 * 1.x handed its whole URL to the connector too.
 */
export function sourceUrl(raw: string): string {
  const url = new URL(raw);
  if (url.protocol !== 'mysql:' && url.protocol !== 'mariadb:') {
    throw new Error('MYSQL_URL must start with mysql:// or mariadb://.');
  }
  if (!url.pathname.slice(1)) {
    throw new Error('MYSQL_URL must name a database.');
  }

  // Read values the way @prisma/adapter-mariadb did: dates as the stored
  // UTC strings, JSON as its text. The last value of an option wins.
  const options = 'dateStrings=true&autoJsonMap=false&jsonStrings=true';
  url.search = url.search ? `${url.search}&${options}` : options;

  // The connector knows only its own scheme.
  return url.href.replace(/^mysql:/, 'mariadb:');
}

async function connectSource(): Promise<mariadb.Connection> {
  const raw = process.env.MYSQL_URL;
  if (!raw) {
    throw new Error('Set MYSQL_URL to the MySQL / MariaDB database to import.');
  }

  return mariadb.createConnection(sourceUrl(raw));
}

async function assertSourceRelease(source: mariadb.Connection): Promise<void> {
  const migrations = await source.query<
    {
      migration_name: string;
      finished_at: string | null;
      rolled_back_at: string | null;
    }[]
  >(
    'SELECT migration_name, finished_at, rolled_back_at FROM _prisma_migrations',
  );

  const failed = migrations.filter(
    (m) => m.finished_at === null && m.rolled_back_at === null,
  );
  if (failed.length > 0) {
    throw new Error(
      `The source has unfinished migrations: ${failed.map((m) => m.migration_name).join(', ')}.`,
    );
  }

  const applied = migrations
    .filter((m) => m.rolled_back_at === null)
    .map((m) => m.migration_name)
    .sort();
  const last = applied.at(-1);
  if (last !== SOURCE_SCHEMA_MIGRATION) {
    throw new Error(
      `The source must be at the last 1.x release (last migration ` +
        `${SOURCE_SCHEMA_MIGRATION}), but its last one is ${last ?? 'none'}.`,
    );
  }

  const dataRows = await source.query<{ name: string }[]>(
    'SELECT name FROM _data_migrations',
  );
  const dataApplied = new Set(dataRows.map((row) => row.name));
  const missing = SOURCE_DATA_MIGRATIONS.filter((n) => !dataApplied.has(n));
  if (missing.length > 0) {
    throw new Error(
      `The source has not run these data migrations: ${missing.join(', ')}. ` +
        'Run `npm run data:migrate` on the last 1.x release first.',
    );
  }
}

async function targetColumns(target: Client): Promise<Map<string, Column[]>> {
  const { rows } = await target.query<{
    table_name: string;
    column_name: string;
    type: string;
    typname: string;
  }>(`
    SELECT c.relname AS table_name,
           a.attname AS column_name,
           format_type(a.atttypid, a.atttypmod) AS type,
           t.typname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
    JOIN pg_type t ON t.oid = a.atttypid
    WHERE c.relkind = 'r'
    ORDER BY c.relname, a.attnum
  `);

  const tables = new Map<string, Column[]>();
  for (const row of rows) {
    if (SKIPPED_TABLES.has(row.table_name)) {
      continue;
    }
    const columns = tables.get(row.table_name) ?? [];
    columns.push({
      name: row.column_name,
      type: row.type,
      typname: row.typname,
    });
    tables.set(row.table_name, columns);
  }

  return tables;
}

async function sourceColumns(
  source: mariadb.Connection,
): Promise<Map<string, Set<string>>> {
  const rows = await source.query<
    { table_name: string; column_name: string }[]
  >(
    `SELECT TABLE_NAME AS table_name, COLUMN_NAME AS column_name
     FROM information_schema.columns
     WHERE table_schema = DATABASE()`,
  );

  const tables = new Map<string, Set<string>>();
  for (const row of rows) {
    if (SKIPPED_TABLES.has(row.table_name)) {
      continue;
    }
    const columns = tables.get(row.table_name) ?? new Set<string>();
    columns.add(row.column_name);
    tables.set(row.table_name, columns);
  }

  return tables;
}

/** Same tables, same columns: nothing is dropped or left unfilled silently. */
function assertSameShape(
  target: Map<string, Column[]>,
  source: Map<string, Set<string>>,
): void {
  const problems: string[] = [];

  for (const table of source.keys()) {
    if (!target.has(table)) {
      problems.push(`table ${table} exists only in the source`);
    }
  }
  for (const [table, columns] of target) {
    const sourceTable = source.get(table);
    if (!sourceTable) {
      problems.push(`table ${table} is missing in the source`);
      continue;
    }
    const names = new Set(columns.map((c) => c.name));
    for (const name of sourceTable) {
      if (!names.has(name)) {
        problems.push(`column ${table}.${name} exists only in the source`);
      }
    }
    for (const name of names) {
      if (!sourceTable.has(name)) {
        problems.push(`column ${table}.${name} is missing in the source`);
      }
    }
  }

  if (problems.length > 0) {
    throw new Error(
      `Source and target schemas differ:\n- ${problems.join('\n- ')}`,
    );
  }
}

async function assertTargetEmpty(
  target: Client,
  tables: string[],
): Promise<void> {
  for (const table of tables) {
    if (SELF_FILLED_TABLES.includes(table)) {
      continue;
    }
    const { rowCount } = await target.query(
      `SELECT 1 FROM ${quote(table)} LIMIT 1`,
    );
    if (rowCount) {
      throw new Error(
        `Target table ${table} is not empty; import into a freshly migrated database.`,
      );
    }
  }
}

/** Postgres stores no NUL character, neither in text nor escaped in jsonb. */
function withoutNul(text: string, column: Column): string {
  return column.typname === 'jsonb'
    ? // An even number of backslashes before it are escaped ones of their own.
      text.replace(/(?<!\\)((?:\\\\)*)\\u0000/g, '$1')
    : text.replaceAll('\0', '');
}

/** Text for an explicit cast to the column's type. */
export function toParameter(value: unknown, column: Column): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (column.typname === 'bool') {
    // TINYINT(1) arrives as 0 / 1.
    return Number(value) !== 0 ? 'true' : 'false';
  }
  if (typeof value === 'string') {
    return withoutNul(value, column);
  }
  if (typeof value === 'number' || typeof value === 'bigint') {
    return value.toString();
  }
  if (Buffer.isBuffer(value)) {
    return column.typname === 'bytea'
      ? `\\x${value.toString('hex')}`
      : withoutNul(value.toString('utf8'), column);
  }

  throw new Error(
    `Unexpected ${typeof value} for ${column.name} (${column.type}).`,
  );
}

async function copyTable(
  target: Client,
  source: mariadb.Connection,
  table: string,
  columns: Column[],
): Promise<number> {
  const columnList = columns.map((c) => quote(c.name)).join(', ');
  const sourceList = columns.map((c) => `\`${c.name}\``).join(', ');
  const batchRows = Math.max(
    1,
    Math.min(MAX_BATCH_ROWS, Math.floor(MAX_PARAMETERS / columns.length)),
  );

  let batch: unknown[][] = [];
  let copied = 0;

  const flush = async () => {
    if (batch.length === 0) {
      return;
    }
    const params: (string | null)[] = [];
    const values = batch.map((row) => {
      const placeholders = columns.map((column, i) => {
        params.push(toParameter(row[i], column));
        return `$${params.length.toString()}::${column.type}`;
      });
      return `(${placeholders.join(', ')})`;
    });
    await target.query(
      `INSERT INTO ${quote(table)} (${columnList}) VALUES ${values.join(', ')}`,
      params,
    );
    copied += batch.length;
    batch = [];
  };

  const stream = source.queryStream({
    sql: `SELECT ${sourceList} FROM \`${table}\``,
    rowsAsArray: true,
  });
  for await (const row of stream as AsyncIterable<unknown[]>) {
    batch.push(row);
    if (batch.length >= batchRows) {
      await flush();
    }
  }
  await flush();

  return copied;
}

async function lowercaseEmails(target: Client): Promise<void> {
  for (const [table, column] of EMAIL_COLUMNS) {
    try {
      const { rowCount } = await target.query(
        `UPDATE ${quote(table)} SET ${quote(column)} = lower(trim(${quote(column)}))
         WHERE ${quote(column)} <> lower(trim(${quote(column)}))`,
      );
      if (rowCount) {
        console.log(
          `  lowercased ${rowCount.toString()} address(es) in ${table}`,
        );
      }
    } catch (cause) {
      if ((cause as { code?: unknown }).code !== UNIQUE_VIOLATION) {
        throw cause;
      }
      throw new Error(
        `Lowercasing ${table}.${column} would create duplicates; merge them in the source first.`,
        { cause },
      );
    }
  }
}

export async function lowercaseGroups(
  target: Pick<Client, 'query'>,
): Promise<void> {
  const update = async (table: string, sql: string) => {
    const { rowCount } = await target.query(sql);
    if (rowCount) {
      console.log(
        `  lowercased country codes in ${rowCount.toString()} row(s) of ${table}`,
      );
    }
  };

  for (const [table, column] of GROUP_COLUMNS) {
    await update(
      table,
      `UPDATE ${quote(table)} SET ${quote(column)} = lower(${quote(column)})
       WHERE ${quote(column)} <> lower(${quote(column)})`,
    );
  }

  await update(
    'events',
    `UPDATE events SET countries = lower(countries::text)::jsonb
     WHERE countries::text <> lower(countries::text)`,
  );
  for (const column of PER_GROUP_COLUMNS) {
    // CASE, as only an object has keys to read.
    await update(
      'events',
      `UPDATE events SET ${quote(column)} = (
         SELECT jsonb_object_agg(lower(key), value)
         FROM jsonb_each(${quote(column)})
       )
       WHERE CASE WHEN jsonb_typeof(${quote(column)}) = 'object' THEN EXISTS (
         SELECT 1 FROM jsonb_object_keys(${quote(column)}) AS key
         WHERE key <> lower(key)
       ) ELSE false END`,
    );
  }
}

/** Serial columns continue after the highest imported id. */
async function resetSequences(target: Client): Promise<void> {
  const { rows: serials } = await target.query<{
    table_name: string;
    column_name: string;
  }>(`
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND column_default LIKE 'nextval(%'
  `);

  for (const { table_name: table, column_name: column } of serials) {
    await target.query(
      `SELECT setval(pg_get_serial_sequence($1, $2),
              COALESCE((SELECT MAX(${quote(column)}) FROM ${quote(table)}), 0) + 1,
              false)`,
      [quote(table), column],
    );
  }
}

async function importAll(
  target: Client,
  source: mariadb.Connection,
  tables: Map<string, Column[]>,
  dryRun: boolean,
): Promise<void> {
  await target.query('BEGIN');
  try {
    // Dropped while copying, so tables can be filled in any order, and
    // re-added at the end, which checks every imported row against them.
    const { rows: foreignKeys } = await target.query<{
      table_name: string;
      name: string;
      definition: string;
    }>(`
        SELECT conrelid::regclass::text AS table_name,
               conname AS name,
               pg_get_constraintdef(oid) AS definition
        FROM pg_constraint
        WHERE contype = 'f' AND connamespace = 'public'::regnamespace
      `);
    for (const fk of foreignKeys) {
      await target.query(
        `ALTER TABLE ${fk.table_name} DROP CONSTRAINT ${quote(fk.name)}`,
      );
    }

    for (const table of SELF_FILLED_TABLES) {
      await target.query(`DELETE FROM ${quote(table)}`);
    }

    for (const [table, columns] of tables) {
      const [{ count }] = await source.query<{ count: bigint }[]>(
        `SELECT COUNT(*) AS count FROM \`${table}\``,
      );
      const copied = await copyTable(target, source, table, columns).catch(
        (cause: unknown) => {
          const reason = cause instanceof Error ? cause.message : String(cause);
          throw new Error(`Copying ${table} failed: ${reason}`, { cause });
        },
      );
      if (BigInt(copied) !== BigInt(count)) {
        throw new Error(
          `${table}: copied ${copied.toString()} of ${count.toString()} rows.`,
        );
      }
      console.log(`  ${table}: ${copied.toString()}`);
    }

    await lowercaseEmails(target);
    await lowercaseGroups(target);
    await resetSequences(target);

    for (const fk of foreignKeys) {
      await target.query(
        `ALTER TABLE ${fk.table_name} ADD CONSTRAINT ${quote(fk.name)} ${fk.definition}`,
      );
    }

    await target.query(dryRun ? 'ROLLBACK' : 'COMMIT');
  } catch (error) {
    await target.query('ROLLBACK').catch(() => undefined);
    throw error;
  }
}

export async function main(argv = process.argv.slice(2)): Promise<void> {
  const { dryRun } = parseArgs(argv);
  // Without one, pg would fall back to a local default database.
  const targetUrl = process.env.DATABASE_URL;
  if (!targetUrl) {
    throw new Error(
      'Set DATABASE_URL to the Postgres database to import into.',
    );
  }
  const source = await connectSource();
  // The columns hold UTC without a time zone, as the source's do.
  const target = new Client({
    connectionString: targetUrl,
    options: '-c TimeZone=UTC',
  });

  try {
    await target.connect();
    // One snapshot for every table, even if something still writes.
    await source.query(
      'SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ',
    );
    await source.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');

    await assertSourceRelease(source);
    const tables = await targetColumns(target);
    assertSameShape(tables, await sourceColumns(source));
    await assertTargetEmpty(target, [...tables.keys()]);

    console.log(`Importing ${tables.size.toString()} tables…`);
    await importAll(target, source, tables, dryRun);
    console.log(
      dryRun
        ? 'Dry run complete: everything checked out, nothing kept.'
        : 'Import complete.',
    );
  } finally {
    await source.end();
    await target.end();
  }
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  config({ quiet: true });
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
