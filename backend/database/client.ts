import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '#generated/prisma/client.js';
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

/** Prisma client shared by the factories, seeders, scripts and tests. */
const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL ?? '',
    // The columns hold UTC without a time zone.
    options: '-c TimeZone=UTC',
  }),
});

export default prisma;
