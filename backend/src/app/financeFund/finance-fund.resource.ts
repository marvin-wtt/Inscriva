import type {
  FinanceFund as FinanceFundData,
  Translatable,
} from '@inscriva/common/entities';
import { JsonResource } from '#core/resource/JsonResource';
import { readBankAccount } from '#app/finance/finance.bank-account';
import type { FinanceFund } from '#generated/prisma/client';

export class FinanceFundResource extends JsonResource<
  FinanceFund,
  FinanceFundData
> {
  transform(): FinanceFundData {
    return {
      id: this.data.id,
      name: this.data.name as Translatable,
      kind: this.data.kind,
      bankAccount: readBankAccount(this.data),
      openingBalance: this.data.openingBalance,
      position: this.data.position,
      archivedAt: this.data.archivedAt?.toISOString() ?? null,
      createdAt: this.data.createdAt.toISOString(),
      updatedAt: this.data.updatedAt?.toISOString() ?? null,
    };
  }
}
