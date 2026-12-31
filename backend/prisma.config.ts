import * as dotenv from 'dotenv';
import { definePrismaConfig } from 'prisma/config';
import { defineConfig } from '@prisma/orm-postgres/config';
import { typedJsonControl } from './src/core/database/typed-json.js';

dotenv.config({ quiet: true });

export default definePrismaConfig({
  orm: defineConfig({
    contract: './database/contract.prisma',
    output: 'src/generated/database',
    migrations: { dir: 'database/migrations' },
    extensions: [typedJsonControl],
    db: { connection: process.env.DATABASE_URL },
  }),
});
