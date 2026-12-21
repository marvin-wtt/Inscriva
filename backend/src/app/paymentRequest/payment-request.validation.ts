import { z, type ZodType } from 'zod';
import { DateSchema } from '#core/validation/helper';
import { FINANCE_AMOUNT } from '#app/expense/expense.validation';
import { MAX_BULK_REQUESTS } from '#app/paymentRequest/payment-request.service';
import {
  PAYMENT_DUE_RULES,
  type PaymentCollectionUpdateData,
  type PaymentDueDateUpdateData,
  type PaymentRequestCreateData,
} from '@inscriva/common/entities';

const eventParams = z.object({ eventId: z.ulid() });
const registrationParams = z.object({
  eventId: z.ulid(),
  registrationId: z.ulid(),
});

const DAYS = z.number().int().min(0).max(365);

const showCollection = z.object({ params: eventParams });

const updateCollection = z.object({
  params: eventParams,
  body: z
    .object({
      autoRequests: z.boolean(),
      dueRule: z.enum(PAYMENT_DUE_RULES),
      dueDays: DAYS,
      dueDate: DateSchema.nullable(),
      minDueDays: DAYS,
      autoReminders: z.boolean(),
      reminderAfterDays: DAYS,
      reminderIntervalDays: z.number().int().min(1).max(365),
      maxReminders: z.number().int().min(1).max(10),
    })
    .partial() satisfies ZodType<PaymentCollectionUpdateData>,
});

const store = z.object({
  params: eventParams,
  body: z.object({
    registrationIds: z.array(z.ulid()).min(1).max(MAX_BULK_REQUESTS),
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

const updateDueDate = z.object({
  params: registrationParams,
  body: z.object({
    dueOn: DateSchema,
  }) satisfies ZodType<PaymentDueDateUpdateData>,
});

export default {
  showCollection,
  updateCollection,
  store,
  remind,
  updateDueDate,
};
