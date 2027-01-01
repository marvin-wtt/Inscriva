import { z } from 'zod';

export const DatabaseEnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .regex(/^postgres(ql)?:\/\//, 'Must be a postgresql:// URL.')
    .describe('Database connection URL'),
});
