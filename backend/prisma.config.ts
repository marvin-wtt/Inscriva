import * as dotenv from 'dotenv';
import { definePrismaConfig } from 'prisma/config';
import { defineConfig } from '@prisma/orm-postgres/config';
import { typedJsonControl } from './src/core/database/typed-json.js';

dotenv.config({ quiet: true });

export default definePrismaConfig({
  orm: defineConfig({
    contract: './prisma/contract.prisma',
    output: 'src/generated/prisma8',
    migrations: { dir: 'prisma/migrations' },
    extensions: [typedJsonControl],
    db: { connection: process.env.DATABASE_URL },
  }),
});
