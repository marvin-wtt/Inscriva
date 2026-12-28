import { z, type ZodType } from 'zod';
import { translatable } from '#core/validation/helper';
import {
  INTERNAL_FIELD_TYPES,
  type InternalFieldCreateData,
  type InternalFieldUpdateData,
} from '@inscriva/common/entities';
import { SPECIAL_CATEGORY_DATA_KEYS } from '@inscriva/common/privacy';
import type { InternalFieldSettings } from '@inscriva/common/settings';

const LabelSchema = translatable(z.string().max(255));

const OptionsSchema = z
  .array(
    z.object({
      // Left out for a new option: the server names it.
      value: z.string().min(1).max(191).optional(),
      label: LabelSchema,
    }),
  )
  .min(1)
  .max(50)
  .refine(
    (options) => {
      const values = options.flatMap(({ value }) => value ?? []);
      return new Set(values).size === values.length;
    },
    { error: 'Each option can only appear once' },
  );

const eventParams = z.object({ eventId: z.ulid() });
const fieldParams = eventParams.extend({ internalFieldId: z.ulid() });

const index = z.object({ params: eventParams });

const store = z.object({
  params: eventParams,
  body: z
    .object({
      label: LabelSchema,
      type: z.enum(INTERNAL_FIELD_TYPES),
      options: OptionsSchema.nullable().optional(),
      privacyCategory: z.enum(SPECIAL_CATEGORY_DATA_KEYS).nullable().optional(),
    })
    .refine(({ type, options }) => type !== 'CHOICE' || !!options, {
      error: 'A choice needs options',
      path: ['options'],
    }) satisfies ZodType<InternalFieldCreateData>,
});

const update = z.object({
  params: fieldParams,
  body: z.object({
    label: LabelSchema.optional(),
    type: z.enum(INTERNAL_FIELD_TYPES).optional(),
    options: OptionsSchema.nullable().optional(),
    privacyCategory: z.enum(SPECIAL_CATEGORY_DATA_KEYS).nullable().optional(),
    archived: z.boolean().optional(),
  }) satisfies ZodType<InternalFieldUpdateData>,
});

const destroy = z.object({ params: fieldParams });

export const InternalFieldSettingsValidation = z.object({
  sensitivityReviewPending: z.boolean(),
}) satisfies ZodType<InternalFieldSettings>;

export default { index, store, update, destroy };
