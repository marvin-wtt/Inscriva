import { inject, injectable } from 'inversify';
import type { FinanceFund } from '#generated/prisma/client';
import { BaseService } from '#core/base/BaseService';
import { FinanceFundService } from '#app/financeFund/finance-fund.service';
import type {
  PaymentCollectionGroup,
  PaymentOption,
  Translatable,
} from '@inscriva/common/entities';

/**
 * The ways a fund can be paid into. The only place that decides it, so a
 * provider (phase 4) is a new source here, not a change to mails or jobs.
 * An account without an IBAN offers nothing: no mail says "pay, but we can't
 * tell you how".
 */
export function fundPaymentOptions(
  fund: Pick<
    FinanceFund,
    'kind' | 'bankAccountHolder' | 'bankIban' | 'bankBic'
  >,
): PaymentOption[] {
  if (fund.kind === 'CASH') {
    return [{ kind: 'cash' }];
  }
  if (!fund.bankIban) {
    return [];
  }

  return [
    {
      kind: 'bank_transfer',
      holder: fund.bankAccountHolder,
      iban: fund.bankIban,
      bic: fund.bankBic,
    },
  ];
}

/** Resolves each group's payment options from its fee fund. Never stored. */
@injectable()
export class PaymentOptionResolver extends BaseService {
  constructor(
    @inject(FinanceFundService)
    private readonly fundService: FinanceFundService,
  ) {
    super();
  }

  /** The options of every group of the event, for the settings preview. */
  async forEvent(event: {
    id: string;
    countries: readonly string[];
  }): Promise<PaymentCollectionGroup[]> {
    const groups = event.countries.length > 0 ? event.countries : [null];

    return Promise.all(
      groups.map(async (group) => {
        const fund = await this.feeFund(event.id, group);

        return {
          group,
          fundId: fund.id,
          fundName: fund.name as Translatable,
          options: fundPaymentOptions(fund),
        };
      }),
    );
  }

  /** A function giving a group's options, read once per group. */
  forGroups(
    eventId: string,
  ): (group: string | null) => Promise<PaymentOption[]> {
    const cache = new Map<string | null, Promise<PaymentOption[]>>();

    return (group) => {
      let options = cache.get(group);
      if (!options) {
        options = this.feeFund(eventId, group).then(fundPaymentOptions);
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
