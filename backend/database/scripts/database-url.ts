/** `DATABASE_URL`, or an error: without it, pg falls back to a local database. */
export function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('Set DATABASE_URL to the PostgreSQL database.');
  }

  return url;
}
