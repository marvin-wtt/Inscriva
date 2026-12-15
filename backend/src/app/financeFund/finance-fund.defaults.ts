import type { FinanceFundKind, Translatable } from '@inscriva/common/entities';
import { localesForCountries, type Localized } from '@inscriva/common/locales';
import { ulid } from '#utils/ulid';

const DEFAULT_FUND_NAME: Localized = {
  en: 'Shared funds',
  de: 'Gemeinsame Kasse',
  fr: 'Caisse commune',
  pl: 'Wspólna kasa',
  cs: 'Společná pokladna',
};

/** A new event's funds and fee defaults; the ids are fresh. */
export interface FinanceFundSeed {
  funds: {
    id: string;
    name: Translatable;
    kind?: FinanceFundKind;
    bankAccountHolder?: string | null;
    bankIban?: string | null;
    bankBic?: string | null;
    position: number;
  }[];
  feeFunds: { group: string; fundId: string }[];
}

/**
 * One fund, named in each language the event's groups write in, receiving
 * every group's fees.
 */
export function defaultFinanceFunds(
  countries: readonly string[],
): FinanceFundSeed {
  const id = ulid();

  return {
    funds: [
      {
        id,
        name: Object.fromEntries(
          localesForCountries(countries).map((locale) => [
            locale,
            DEFAULT_FUND_NAME[locale],
          ]),
        ),
        position: 0,
      },
    ],
    feeFunds: countries.map((group) => ({ group, fundId: id })),
  };
}
