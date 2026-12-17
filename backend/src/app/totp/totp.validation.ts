import { z, type ZodType } from 'zod';
import type { TotpEnableData } from '@inscriva/common/entities';

const enable = z.object({
  body: z.object({
    otp: z.string().length(6),
  }) satisfies ZodType<TotpEnableData>,
});

export default { enable };
