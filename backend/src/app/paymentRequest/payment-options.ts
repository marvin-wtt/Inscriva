import { inject, injectable } from 'inversify';
import type { FinanceFund } from '#generated/prisma/client';
import { found } from '#core/database/found';
import { models } from '#core/database/orm.client';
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
export class PaymentOptionResolver {
  constructor(
    @inject(FinanceFundService)
    private readonly fundService: FinanceFundService,
  ) {}

  /** Every group's fee fund, and the ways to pay the event offers. */
  async forEvent(event: OptionEvent): Promise<{
    groups: PaymentCollectionGroup[];
    methods: PaymentOptionKind[];
  }> {
    const codes = event.countries.length > 0 ? event.countries : [null];
    // One by one: a caller's transaction has a single connection.
    const groups: PaymentCollectionGroup[] = [];
    for (const group of codes) {
      groups.push(groupOf(group, await this.feeFund(event.id, group)));
    }
    const collection = await models()
      .PaymentCollection.select('methods')
      .where({ eventId: event.id })
      .first();
    const chosen = collection?.methods;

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
      const offered = await methods;
      const fund = await this.feeFund(event.id, group);

      return paymentOptions(groupOf(group, fund).bankAccount, offered);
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

    return found(await models().FinanceFund.where({ id: fundId }).first());
  }
}
