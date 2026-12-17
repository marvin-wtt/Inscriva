import { z, type ZodType } from 'zod';
import { LocaleSchema, PasswordSchema } from '#core/validation/helper';
import type { ProfileUpdateData } from '@inscriva/common/entities';

const update = z.object({
  body: z
    .object({
      email: z.email(),
      password: PasswordSchema,
      name: z.string(),
      locale: LocaleSchema,
    })
    .strict()
    .partial() satisfies ZodType<ProfileUpdateData>,
});

export default { update };
