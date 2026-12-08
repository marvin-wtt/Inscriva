import { z, type ZodType } from 'zod';
import type { RoommatePreferenceUpdateData } from '@inscriva/common/entities';

// More wishes than this stop being a preference.
const MAX_WISHES = 20;

const index = z.object({
  params: z.object({
    eventId: z.ulid(),
  }),
});

const update = z
  .object({
    params: z.object({
      eventId: z.ulid(),
      registrationId: z.ulid(),
    }),
    body: z.object({
      registrationIds: z
        .array(z.ulid())
        .max(MAX_WISHES)
        .refine((ids) => new Set(ids).size === ids.length, {
          error: 'Duplicate registration id',
        }),
      nothingToLink: z.boolean().optional(),
      answersFingerprint: z
        .string()
        .regex(/^[0-9a-f]{64}$/)
        .nullish(),
    }) satisfies ZodType<RoommatePreferenceUpdateData>,
  })
  .refine(
    ({ params, body }) => !body.registrationIds.includes(params.registrationId),
    { error: 'A registration cannot wish for itself', path: ['body'] },
  )
  .refine(
    ({ body }) => !body.nothingToLink || body.registrationIds.length === 0,
    { error: 'Nothing to link takes no wishes', path: ['body'] },
  );

export default {
  index,
  update,
};
