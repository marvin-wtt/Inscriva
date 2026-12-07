/**
 * ISO 639-1 codes, lower-case as stored. Names come from `Intl.DisplayNames`,
 * like the countries' do.
 */
export const LANGUAGE_CODES = [
  'aa',
  'ab',
  'ae',
  'af',
  'ak',
  'am',
  'an',
  'ar',
  'as',
  'av',
  'ay',
  'az',
  'ba',
  'be',
  'bg',
  'bi',
  'bm',
  'bn',
  'bo',
  'br',
  'bs',
  'ca',
  'ce',
  'ch',
  'co',
  'cr',
  'cs',
  'cu',
  'cv',
  'cy',
  'da',
  'de',
  'dv',
  'dz',
  'ee',
  'el',
  'en',
  'eo',
  'es',
  'et',
  'eu',
  'fa',
  'ff',
  'fi',
  'fj',
  'fo',
  'fr',
  'fy',
  'ga',
  'gd',
  'gl',
  'gn',
  'gu',
  'gv',
  'ha',
  'he',
  'hi',
  'ho',
  'hr',
  'ht',
  'hu',
  'hy',
  'hz',
  'ia',
  'id',
  'ie',
  'ig',
  'ii',
  'ik',
  'io',
  'is',
  'it',
  'iu',
  'ja',
  'jv',
  'ka',
  'kg',
  'ki',
  'kj',
  'kk',
  'kl',
  'km',
  'kn',
  'ko',
  'kr',
  'ks',
  'ku',
  'kv',
  'kw',
  'ky',
  'la',
  'lb',
  'lg',
  'li',
  'ln',
  'lo',
  'lt',
  'lu',
  'lv',
  'mg',
  'mh',
  'mi',
  'mk',
  'ml',
  'mn',
  'mr',
  'ms',
  'mt',
  'my',
  'na',
  'nb',
  'nd',
  'ne',
  'ng',
  'nl',
  'nn',
  'no',
  'nr',
  'nv',
  'ny',
  'oc',
  'oj',
  'om',
  'or',
  'os',
  'pa',
  'pi',
  'pl',
  'ps',
  'pt',
  'qu',
  'rm',
  'rn',
  'ro',
  'ru',
  'rw',
  'sa',
  'sc',
  'sd',
  'se',
  'sg',
  'si',
  'sk',
  'sl',
  'sm',
  'sn',
  'so',
  'sq',
  'sr',
  'ss',
  'st',
  'su',
  'sv',
  'sw',
  'ta',
  'te',
  'tg',
  'th',
  'ti',
  'tk',
  'tl',
  'tn',
  'to',
  'tr',
  'ts',
  'tt',
  'tw',
  'ty',
  'ug',
  'uk',
  'ur',
  'uz',
  've',
  'vi',
  'vo',
  'wa',
  'wo',
  'xh',
  'yi',
  'yo',
  'za',
  'zh',
  'zu',
] as const;

const KNOWN_LANGUAGES: ReadonlySet<string> = new Set(LANGUAGE_CODES);

export function isLanguageCode(code: unknown): code is string {
  return typeof code === 'string' && KNOWN_LANGUAGES.has(code);
}

/** The language's name in `locale`, the code when unknown. */
export function languageName(code: string, locale: string): string {
  if (!code) {
    return '';
  }

  try {
    const displayNames = new Intl.DisplayNames([locale], { type: 'language' });
    return displayNames.of(code) ?? code;
  } catch {
    return code;
  }
}

/**
 * The language most likely spoken in a country, from the CLDR data the
 * runtime ships (`ch` → `de`). One per country: a group from a country of
 * several languages gets the others from the form author. It only picks what
 * a form asks about — never what anyone speaks.
 */
export function primaryLanguage(country: string): string | undefined {
  if (!country) {
    return undefined;
  }

  try {
    const { language } = new Intl.Locale(
      `und-${country.toUpperCase()}`,
    ).maximize();

    return isLanguageCode(language) ? language : undefined;
  } catch {
    return undefined;
  }
}

/** The languages of an event's groups, each once, in the groups' order. */
export function groupLanguages(countries: readonly string[]): string[] {
  const languages = countries
    .map(primaryLanguage)
    .filter((language): language is string => !!language);

  return [...new Set(languages)];
}
