import { z, type ZodType } from 'zod';
import { PAUSABLE_FEATURES } from '@inscriva/common/feature-pause';
import type { FeaturePauseCreateData } from '@inscriva/common/entities';
import { nullableTranslatable } from '#core/validation/helper';

const params = z.object({
  feature: z.enum(PAUSABLE_FEATURES),
});

const pause = z.object({
  params,
  body: z.object({
    note: nullableTranslatable(z.string().trim().max(500)),
  }) satisfies ZodType<FeaturePauseCreateData>,
});

const resume = z.object({
  params,
});

export default {
  pause,
  resume,
};
