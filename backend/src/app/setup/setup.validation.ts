import { z } from 'zod';
import { PasswordSchema } from '#core/validation/helper';
import { refinePasswordContext } from '#core/validation/password';

const setup = z.object({
  body: z
    .object({
      token: z.string().min(1),
      name: z.string().min(1),
      email: z.email(),
      password: PasswordSchema,
    })
    .superRefine(refinePasswordContext),
});

export default {
  setup,
};
