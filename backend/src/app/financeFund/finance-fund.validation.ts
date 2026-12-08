import { z, type ZodType } from 'zod';
import type {
  FinanceFeeFunds,
  FinanceFundCreateData,
  FinanceFundUpdateData,
} from '@inscriva/common/entities';
import { translatable } from '#core/validation/helper';
import { BANK_ACCOUNT } from '#app/finance/finance.bank-account';

const NAME = translatable(z.string().trim().min(1).max(100));
const OPENING = z.number().int().min(0).max(100_000_000);
const KIND = z.enum(['CASH', 'ACCOUNT']);

const eventParams = z.object({ eventId: z.ulid() });
const fundParams = z.object({ eventId: z.ulid(), financeFundId: z.ulid() });

const index = z.object({ params: eventParams });

const store = z.object({
  params: eventParams,
  body: z.object({
    name: NAME,
    kind: KIND.optional(),
    bankAccount: BANK_ACCOUNT.optional(),
    openingBalance: OPENING.optional(),
  }) satisfies ZodType<FinanceFundCreateData>,
});

const update = z.object({
  params: fundParams,
  body: z.object({
    name: NAME.optional(),
    kind: KIND.optional(),
    bankAccount: BANK_ACCOUNT.optional(),
    openingBalance: OPENING.optional(),
    archived: z.boolean().optional(),
  }) satisfies ZodType<FinanceFundUpdateData>,
});

const order = z.object({
  params: eventParams,
  body: z.object({ ids: z.array(z.ulid()).min(1).max(100) }),
});

const destroy = z.object({ params: fundParams });

const feeFunds = z.object({ params: eventParams });

const updateFeeFunds = z.object({
  params: eventParams,
  body: z.object({
    feeFunds: z.record(z.string().regex(/^[a-z]{2}$/), z.ulid()),
  }) satisfies ZodType<{ feeFunds: FinanceFeeFunds }>,
});

export default {
  index,
  store,
  update,
  order,
  destroy,
  feeFunds,
  updateFeeFunds,
};
