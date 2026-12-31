import * as dotenv from 'dotenv';
import { defineConfig } from '@prisma/prisma7/config';

dotenv.config({ quiet: true });

export default defineConfig({
  schema: 'database/schema.prisma',
  datasource: {
    // Do not use the env helper function as the URL is not guaranteed to be set
    // in CI environments. Pass `undefined` (not `''`) when unset: Prisma 7 treats
    // an empty string as an invalid URL, but an omitted value as "not provided".
    url: process.env.DATABASE_URL,
  },
});
