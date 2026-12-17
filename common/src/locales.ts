import { primaryLanguage } from './utils/languages.js';

/**
 * The languages the application ships content in - forms, table templates,
 * message templates and the frontend's own UI all carry a translation per
 * entry here. Kept in one place so frontend and backend can't drift apart on
 * what "supported" means.
 */
export const APP_LOCALES = ['en', 'de', 'fr', 'cs', 'pl'] as const;

export type AppLocale = (typeof APP_LOCALES)[number];

/** A text in every app locale: adding a locale makes each missing one fail to compile. */
export type Localized = Record<AppLocale, string>;

const COUNTRY_LOCALE_MAP = {
  de: 'de',
  fr: 'fr',
  gb: 'en',
  us: 'en',
  pl: 'pl',
  cz: 'cs',
} as const satisfies Record<string, AppLocale>;

/**
 * The countries older event texts were keyed by, and their language: a key of
 * such a text (`gb`, `cz`) is matched to its locale (`en`, `cs`) when read.
 */
export const COUNTRY_LOCALES: Readonly<Record<string, AppLocale>> =
  COUNTRY_LOCALE_MAP;

/** The app locale a country writes in, English when the app doesn't ship its language. */
export function localeForCountry(country: string): AppLocale {
  const language = primaryLanguage(country.toLowerCase());

  return APP_LOCALES.find((locale) => locale === language) ?? 'en';
}

/** The app locales an event's countries write in, in `APP_LOCALES` order. */
export function localesForCountries(countries: readonly string[]): AppLocale[] {
  const wanted = new Set(countries.map(localeForCountry));

  return APP_LOCALES.filter((locale) => wanted.has(locale));
}
