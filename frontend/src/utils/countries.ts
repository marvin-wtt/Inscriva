import { COUNTRY_CODES, countryName } from '@inscriva/common/utils';

export { countryName };

const SUGGESTION_LIMIT = 5;

// Short names people type that no display name starts with.
const ALIASES: Readonly<Record<string, readonly string[]>> = {
  gb: ['uk', 'great britain', 'england'],
  us: ['usa', 'america'],
};

const KNOWN: ReadonlySet<string> = new Set(COUNTRY_CODES);

// One `Intl.DisplayNames` per call: building it is far dearer than a lookup.
function namesIn(locale: string): (code: string) => string {
  const displayNames = new Intl.DisplayNames([locale], { type: 'region' });

  return (code) => displayNames.of(code.toUpperCase()) ?? code.toUpperCase();
}

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/**
 * The visitor's own country, from the browser's languages: the first one
 * naming a region (`de-AT`), else the likeliest region of the first language.
 */
export function browserCountry(
  languages: readonly string[] = navigator.languages,
): string | undefined {
  const tags = languages.flatMap((tag) => {
    try {
      return [new Intl.Locale(tag)];
    } catch {
      return [];
    }
  });
  const region =
    tags.find((tag) => tag.region)?.region ?? tags[0]?.maximize().region;
  const code = region?.toLowerCase();

  return code && KNOWN.has(code) ? code : undefined;
}

/**
 * The countries to offer first: every selected one, then up to five of the
 * candidates, most relevant first, each once and only if it may be chosen.
 */
export function suggestedCountries(
  selected: readonly string[],
  candidates: readonly (string | null | undefined)[],
  allowed: readonly string[],
): string[] {
  const offered = new Set(allowed);
  const extra = [...new Set(candidates)]
    .filter((code): code is string => !!code && offered.has(code))
    .filter((code) => !selected.includes(code))
    .slice(0, SUGGESTION_LIMIT);

  return [...selected.filter((code) => offered.has(code)), ...extra];
}

/** `codes` sorted by their name in `locale`. */
export function sortCountries(
  codes: readonly string[],
  locale: string,
): string[] {
  const collator = new Intl.Collator(locale);
  const name = namesIn(locale);
  const names = new Map(codes.map((code) => [code, name(code)]));

  return [...codes].sort((a, b) =>
    collator.compare(names.get(a) ?? a, names.get(b) ?? b),
  );
}

/**
 * The countries matching `query` by their name in `locale` or in English, a
 * common short name or their code, ignoring case and accents. Names starting
 * with the query come first, then those with a word starting with it.
 */
export function searchCountries(
  codes: readonly string[],
  query: string,
  locale: string,
): string[] {
  const needle = normalize(query);
  if (!needle) {
    return sortCountries(codes, locale);
  }

  const localName = namesIn(locale);
  const englishName = namesIn('en');
  const rank = (code: string): number => {
    if (code === needle) {
      return 0;
    }
    const names = [
      localName(code),
      englishName(code),
      ...(ALIASES[code] ?? []),
    ].map(normalize);

    if (names.some((name) => name.startsWith(needle))) {
      return 1;
    }
    if (
      names.some((name) =>
        name.split(/[\s-]+/).some((word) => word.startsWith(needle)),
      )
    ) {
      return 2;
    }
    return names.some((name) => name.includes(needle)) ? 3 : Infinity;
  };

  const ranked = codes
    .map((code) => ({ code, rank: rank(code) }))
    .filter((entry) => entry.rank !== Infinity);
  const order = new Map(
    sortCountries(
      ranked.map((entry) => entry.code),
      locale,
    ).map((code, index) => [code, index]),
  );

  return ranked
    .sort(
      (a, b) =>
        a.rank - b.rank || (order.get(a.code) ?? 0) - (order.get(b.code) ?? 0),
    )
    .map((entry) => entry.code);
}
