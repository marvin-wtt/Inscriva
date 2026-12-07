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
          message: 'Duplicate registration id',
        }),
    }) satisfies ZodType<RoommatePreferenceUpdateData>,
  })
  .refine(
    ({ params, body }) => !body.registrationIds.includes(params.registrationId),
    { message: 'A registration cannot wish for itself', path: ['body'] },
  );

export default {
  index,
  update,
};
