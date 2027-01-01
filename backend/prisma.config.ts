import * as dotenv from 'dotenv';
import { definePrismaConfig } from 'prisma/config';
import { defineConfig } from '@prisma/orm-postgres/config';
import { typedJsonControl } from './src/core/database/typed-json.js';

dotenv.config({ quiet: true });

const url = process.env.DATABASE_URL;
const isPostgres = /^postgres(ql)?:\/\//.test(url ?? '');
// Left out below, so a migration fails at once; Prisma would try it for half a
// minute. Not thrown, as emitting the contract needs no database.
if (url && !isPostgres) {
  console.error(
    'Ignoring DATABASE_URL: it must be a postgresql:// URL. To move from ' +
      'MySQL / MariaDB, see docs/src/self-hosting/postgres.md.',
  );
}

export default definePrismaConfig({
  orm: defineConfig({
    contract: './database/contract.prisma',
    output: 'src/generated/database',
    migrations: { dir: 'database/migrations' },
    extensions: [typedJsonControl],
    db: { connection: isPostgres ? url : undefined },
  }),
});
