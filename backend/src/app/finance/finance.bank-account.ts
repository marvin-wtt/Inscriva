import { z, type ZodType } from 'zod';
import {
  isValidBic,
  isValidIban,
  normalizeBic,
  normalizeIban,
} from '@inscriva/common/utils';
import type { BankAccount } from '@inscriva/common/entities';

/** The three columns a record keeps a bank account in. */
interface BankAccountColumns {
  bankAccountHolder: string | null;
  bankIban: string | null;
  bankBic: string | null;
}

/** All or nothing; `null` clears it. */
export const BANK_ACCOUNT = z
  .object({
    holder: z.string().trim().min(1).max(255),
    iban: z
      .string()
      .transform(normalizeIban)
      .refine(isValidIban, { error: 'Invalid IBAN' }),
    bic: z
      .string()
      .transform(normalizeBic)
      .pipe(
        z.union([
          z.literal(''),
          z.string().refine(isValidBic, { error: 'Invalid BIC' }),
        ]),
      )
      .transform((bic) => bic || null)
      .nullable()
      .default(null),
  })
  .nullable() satisfies ZodType<BankAccount | null>;

/** The columns as one value; `null` unless all required ones are set. */
export function readBankAccount(
  record: BankAccountColumns,
): BankAccount | null {
  if (!record.bankAccountHolder || !record.bankIban) {
    return null;
  }

  return {
    holder: record.bankAccountHolder,
    iban: record.bankIban,
    bic: record.bankBic,
  };
}

export function bankAccountColumns(
  bankAccount: BankAccount | null,
): BankAccountColumns {
  return {
    bankAccountHolder: bankAccount?.holder ?? null,
    bankIban: bankAccount?.iban ?? null,
    bankBic: bankAccount?.bic ?? null,
  };
}
