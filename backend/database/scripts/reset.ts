import { execFileSync } from 'node:child_process';
import { config } from 'dotenv';
import { Client } from 'pg';
import { databaseUrl } from './database-url.js';

/** DESTRUCTIVE: drops everything in the database, then migrates it from empty. */
config({ quiet: true });

const client = new Client({ connectionString: databaseUrl() });
await client.connect();
try {
  // `prisma` holds the signature and history of the applied migrations.
  await client.query('DROP SCHEMA IF EXISTS prisma CASCADE');
  await client.query('DROP SCHEMA IF EXISTS public CASCADE');
  await client.query('CREATE SCHEMA public');
} finally {
  await client.end();
}

// A shell, so `npm` still resolves to `npm.cmd` on Windows.
execFileSync('npm run db:migrate', { shell: true, stdio: 'inherit' });
