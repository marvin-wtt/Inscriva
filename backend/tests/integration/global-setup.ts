import { spawn } from 'node:child_process';
import path from 'node:path';
import { Client } from 'pg';
import { integrationWorkerCount, workerDatabaseUrl } from './workers.js';

const backendRoot = path.resolve(import.meta.dirname, '..', '..');

/**
 * Recreates and migrates one database per worker (see `workers.ts`), so the
 * workers never share rows and each starts from the current schema.
 *
 * The database user needs CREATEDB, not just access to the database named in
 * DATABASE_URL — CI connects as the `postgres` superuser.
 */
export default async function setup(): Promise<void> {
  const baseUrl = process.env.DATABASE_URL;
  if (!baseUrl) {
    throw new Error('DATABASE_URL is not set for the integration tests.');
  }

  const urls = Array.from({ length: integrationWorkerCount() }, (_, i) =>
    workerDatabaseUrl(baseUrl, i + 1),
  );

  const client = new Client({ connectionString: baseUrl });
  await client.connect();
  try {
    for (const url of urls) {
      const name = new URL(url).pathname.slice(1);
      await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
      await client.query(`CREATE DATABASE "${name}"`);
    }
  } finally {
    await client.end();
  }

  await Promise.all(urls.map(migrate));
}

function migrate(databaseUrl: string) {
  return new Promise<void>((resolve, reject) => {
    // A shell, so `npm` still resolves to `npm.cmd` on Windows.
    const child = spawn('npm run db:migrate', {
      cwd: backendRoot,
      env: { ...process.env, DATABASE_URL: databaseUrl },
      shell: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));

    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      const database = new URL(databaseUrl).pathname.slice(1);
      reject(
        new Error(`Migrating ${database} failed (exit ${code}):\n${output}`),
      );
    });
  });
}
