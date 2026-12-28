import { z, type ZodType } from 'zod';
import { LocaleSchema } from '#core/validation/helper';
import { RegistrationForm } from '#app/registration/registration.form';
import {
  PAYMENT_SETTLEMENTS,
  REGISTRATION_DELETE_REASONS,
  type RegistrationCreateData,
  type RegistrationUpdateData,
  type RegistrationUpdateQuery,
  type RegistrationDeleteQuery,
  type ProofWordings,
} from '@inscriva/common/entities';
import type { EventWithRelations } from '#app/event/event.types';
import { eventGroup } from '@inscriva/common/domain/event';

const RegistrationDataSchema = z.record(z.string(), z.unknown());
const sha256 = z.string().regex(/^[0-9a-f]{64}$/);

// What the browser showed of the questions kept as proof. Bounded, as the
// server stores it on a mismatch.
const proofText = z.string().max(10_000);
const proofWordingsSchema = z
  .record(
    z.string().max(500),
    z.object({
      context: z.array(proofText).max(20),
      title: proofText,
      description: proofText.optional(),
      choices: z.array(proofText).max(200).optional(),
    }),
  )
  .refine((records) => Object.keys(records).length <= 300, {
    error: 'Too many records',
  }) satisfies ZodType<ProofWordings>;

const registrationParams = z.object({
  eventId: z.ulid(),
  registrationId: z.ulid(),
});

const groupOf = (event: EventWithRelations) =>
  z
    .string()
    .toLowerCase()
    .refine((group) => event.countries.includes(group), {
      error: 'Not a group of the event',
    });

const index = z.object({
  params: z.object({
    eventId: z.ulid(),
  }),
});

const show = z.object({
  params: registrationParams,
});

// `fallbackLocale` resolves a missing body locale here, once, so the errors and
// the stored registration share the language the registrant is answered in.
const store = (event: EventWithRelations, fallbackLocale: string) =>
  z.object({
    params: z.object({
      eventId: z.ulid(),
    }),
    body: z
      .object({
        data: RegistrationDataSchema,
        locale: LocaleSchema.nullable()
          .optional()
          .transform((locale) => locale ?? fallbackLocale),
        // Defaults to the only country; required when there are several.
        group: groupOf(event)
          .nullable()
          .optional()
          .transform((group) => eventGroup(event, group)),
        // Untrusted, never stored or charged: compared only
        displayed: z
          .object({
            formVersion: sha256.optional(),
            proof: proofWordingsSchema.optional(),
            total: z.number().int().nonnegative().optional(),
            waitingList: z.boolean().nullable().optional(),
          })
          .optional() satisfies ZodType<RegistrationCreateData['displayed']>,
      })
      // Hands on the form it checked, so what is stored is what was validated.
      .transform(async (body, ctx) => {
        const { data, locale, group } = body;
        if (event.countries.length > 1 && !group) {
          // Only a page loaded before the group step existed sends none.
          ctx.addIssue({
            code: 'custom',
            path: ['group'],
            message: 'A group is required. Please reload the page.',
          });
          return z.NEVER;
        }

        const form = new RegistrationForm(event, group, locale).load(data);

        for (const error of await form.dataErrors()) {
          ctx.addIssue({
            code: 'custom',
            path: ['data'],
            message: `${error.message} '${error.path}'`,
          });
        }

        return { ...body, form };
      }) satisfies ZodType<RegistrationCreateData & { form: RegistrationForm }>,
  });

const update = (event: EventWithRelations) =>
  z.object({
    params: registrationParams,
    body: z
      .object({
        data: RegistrationDataSchema,
        customData: z.record(z.string(), z.unknown()),
        // Keys and values are checked against the event's internal fields.
        customFiles: z.record(z.string(), z.ulid().nullable()),
        status: z.enum(['PENDING', 'WAITLISTED', 'ACCEPTED']).optional(),
        confirmProofMismatch: z.boolean(),
        // A manager moving the registration; the answers stay as given.
        group: groupOf(event),
      })
      .partial() satisfies ZodType<RegistrationUpdateData>,
    query: z
      .object({
        suppressMessage: z.stringbool(),
      })
      .partial() satisfies ZodType<RegistrationUpdateQuery>,
  });

const destroy = z.object({
  params: registrationParams,
  query: z
    .object({
      suppressMessage: z.stringbool(),
      reason: z.enum(REGISTRATION_DELETE_REASONS),
      settlement: z.enum(PAYMENT_SETTLEMENTS),
    })
    .partial() satisfies ZodType<RegistrationDeleteQuery>,
});

export default {
  show,
  export: show,
  index,
  store,
  update,
  destroy,
};
