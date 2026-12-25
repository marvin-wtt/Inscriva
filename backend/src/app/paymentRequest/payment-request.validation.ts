import { z, type ZodType } from 'zod';
import { DateSchema } from '#core/validation/helper';
import { FINANCE_AMOUNT } from '#app/expense/expense.validation';
import {
  MAX_BULK_PAYMENT_REQUESTS,
  PAYMENT_COLLECTION_LIMITS,
  PAYMENT_DUE_RULES,
  PAYMENT_OPTION_KINDS,
  type PaymentCollectionUpdateData,
  type PaymentDueDateUpdateData,
  type PaymentRequestCreateData,
} from '@inscriva/common/entities';
import { MAX_REFERENCE_TEXT } from '@inscriva/common/domain/payment';

const eventParams = z.object({ eventId: z.ulid() });
const registrationParams = z.object({
  eventId: z.ulid(),
  registrationId: z.ulid(),
});

function within(setting: keyof typeof PAYMENT_COLLECTION_LIMITS) {
  const { min, max } = PAYMENT_COLLECTION_LIMITS[setting];

  return z.number().int().min(min).max(max);
}

const showCollection = z.object({ params: eventParams });

const updateCollection = z.object({
  params: eventParams,
  body: z
    .object({
      methods: z
        .array(z.enum(PAYMENT_OPTION_KINDS))
        .min(1)
        .refine((methods) => new Set(methods).size === methods.length),
      referenceText: z
        .string()
        .trim()
        .max(MAX_REFERENCE_TEXT)
        .nullable()
        .transform((text) => (text === '' ? null : text)),
      autoRequests: z.boolean(),
      dueRule: z.enum(PAYMENT_DUE_RULES),
      dueDays: within('dueDays'),
      dueDate: DateSchema.nullable(),
      minDueDays: within('minDueDays'),
      autoReminders: z.boolean(),
      reminderAfterDays: within('reminderAfterDays'),
      reminderIntervalDays: within('reminderIntervalDays'),
      maxReminders: within('maxReminders'),
    })
    .partial() satisfies ZodType<PaymentCollectionUpdateData>,
});

const store = z.object({
  params: eventParams,
  body: z.object({
    registrationIds: z.array(z.ulid()).min(1).max(MAX_BULK_PAYMENT_REQUESTS),
    dueOn: DateSchema.optional(),
    deposit: z
      .union([
        z.object({ amount: FINANCE_AMOUNT }),
        z.object({ percent: z.number().int().min(1).max(99) }),
      ])
      .optional(),
  }) satisfies ZodType<PaymentRequestCreateData>,
});

const remind = z.object({ params: registrationParams });

const resend = z.object({ params: registrationParams });

const showLink = z.object({ params: registrationParams });

const updateDueDate = z.object({
  params: registrationParams,
  body: z.object({
    dueOn: DateSchema,
  }) satisfies ZodType<PaymentDueDateUpdateData>,
});

const showPaymentPage = z.object({
  params: z.object({ token: z.string().max(100) }),
});

export default {
  showPaymentPage,
  showCollection,
  updateCollection,
  store,
  remind,
  resend,
  showLink,
  updateDueDate,
};
