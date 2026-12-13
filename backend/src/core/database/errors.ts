import { Prisma } from '#generated/prisma/client.js';

/** An update or delete found no row matching its `where`. */
export function isRecordNotFound(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2025'
  );
}
