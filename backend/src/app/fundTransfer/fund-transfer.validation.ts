import { z, type ZodType } from 'zod';
import { DateSchema, LocaleSchema } from '#core/validation/helper';
import { FINANCE_AMOUNT } from '#app/expense/expense.validation';
import type {
  FundTransferCreateData,
  FundTransferUpdateData,
} from '@inscriva/common/entities';

const eventParams = z.object({ eventId: z.ulid() });
const transferParams = z.object({
  eventId: z.ulid(),
  fundTransferId: z.ulid(),
});

const fields = {
  fromFundId: z.ulid(),
  toFundId: z.ulid(),
  amount: FINANCE_AMOUNT,
  // Empty while a bank transfer is ordered but not made.
  transferredOn: DateSchema.nullable(),
  note: z
    .string()
    .trim()
    .max(255)
    .nullable()
    .transform((value) => (value === '' ? null : value)),
  locale: LocaleSchema,
  fileIds: z.array(z.ulid()).max(20),
};

const index = z.object({ params: eventParams });
const show = z.object({ params: transferParams });

const store = z.object({
  params: eventParams,
  body: z.object({
    ...fields,
    note: fields.note.optional(),
    locale: fields.locale.optional(),
    fileIds: fields.fileIds.optional(),
  }) satisfies ZodType<FundTransferCreateData>,
});

const update = z.object({
  params: transferParams,
  body: z.object(fields).partial() satisfies ZodType<FundTransferUpdateData>,
});

const destroy = z.object({ params: transferParams });

export default { index, show, store, update, destroy };
