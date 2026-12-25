import { inject, injectable } from 'inversify';
import type { FinanceFund } from '#generated/prisma/client';
import { BaseService } from '#core/base/BaseService';
import { FinanceFundService } from '#app/financeFund/finance-fund.service';
import {
  defaultPaymentMethods,
  paymentOptions,
} from '@inscriva/common/domain/payment';
import type {
  PaymentCollectionGroup,
  PaymentOption,
  PaymentOptionKind,
  Translatable,
} from '@inscriva/common/entities';

function groupOf(
  group: string | null,
  fund: FinanceFund,
): PaymentCollectionGroup {
  const cashBox = fund.kind === 'CASH';

  return {
    group,
    fundId: fund.id,
    fundName: fund.name as Translatable,
    cashBox,
    bankAccount:
      cashBox || !fund.bankIban
        ? null
        : {
            holder: fund.bankAccountHolder,
            iban: fund.bankIban,
            bic: fund.bankBic,
          },
  };
}

interface OptionEvent {
  id: string;
  countries: readonly string[];
}

/**
 * Resolves each group's payment options from the event's methods and the
 * group's fee fund. Never stored.
 */
@injectable()
export class PaymentOptionResolver extends BaseService {
  constructor(
    @inject(FinanceFundService)
    private readonly fundService: FinanceFundService,
  ) {
    super();
  }

  /** Every group's fee fund, and the ways to pay the event offers. */
  async forEvent(event: OptionEvent): Promise<{
    groups: PaymentCollectionGroup[];
    methods: PaymentOptionKind[];
  }> {
    const codes = event.countries.length > 0 ? event.countries : [null];
    const [groups, collection] = await Promise.all([
      Promise.all(
        codes.map(async (group) =>
          groupOf(group, await this.feeFund(event.id, group)),
        ),
      ),
      this.db.paymentCollection.findUnique({
        where: { eventId: event.id },
        select: { methods: true },
      }),
    ]);
    const chosen = collection?.methods as
      PaymentOptionKind[] | null | undefined;

    return { groups, methods: chosen ?? defaultPaymentMethods(groups) };
  }

  /** A function giving a group's options, read once per group. */
  forGroups(
    event: OptionEvent,
  ): (group: string | null) => Promise<PaymentOption[]> {
    const cache = new Map<string | null, Promise<PaymentOption[]>>();
    let methods: Promise<PaymentOptionKind[]> | undefined;

    const read = async (group: string | null) => {
      methods ??= this.forEvent(event).then((result) => result.methods);
      const fund = await this.feeFund(event.id, group);

      return paymentOptions(groupOf(group, fund).bankAccount, await methods);
    };

    return (group) => {
      let options = cache.get(group);
      if (!options) {
        options = read(group);
        cache.set(group, options);
      }

      return options;
    };
  }

  private async feeFund(eventId: string, group: string | null) {
    const fundId = await this.fundService.feeFundId(eventId, group);

    return this.db.financeFund.findUniqueOrThrow({ where: { id: fundId } });
  }
}
