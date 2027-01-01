import { z, type ZodType } from 'zod';
import {
  EmailSchema,
  LocaleSchema,
  PasswordSchema,
} from '#core/validation/helper';
import type { ProfileUpdateData } from '@inscriva/common/entities';

const update = z.object({
  body: z
    .object({
      email: EmailSchema,
      password: PasswordSchema,
      name: z.string(),
      locale: LocaleSchema,
    })
    .strict()
    .partial() satisfies ZodType<ProfileUpdateData>,
});

export default { update };
