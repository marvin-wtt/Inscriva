import type { Localized } from '../locales.js';
import { isLanguageCode } from './languages.js';

/**
 * How well someone speaks a language, from none to native — self-assessed, so
 * coarse on purpose. Stored in answers and the `language_skills` column, so a
 * level is never renamed without a data migration.
 */
export const LANGUAGE_LEVELS = [
  'none',
  'basic',
  'good',
  'fluent',
  'native',
] as const;

export type LanguageLevel = (typeof LANGUAGE_LEVELS)[number];

/** Each asked language's level, by ISO 639-1 code: `{ de: 'native', fr: 'basic' }`. */
export type LanguageSkills = Partial<Record<string, LanguageLevel>>;

/** From this level on, someone can talk with others in the language. */
export const CONVERSATIONAL_LEVEL: LanguageLevel = 'good';

export const LANGUAGE_LEVEL_LABELS: Record<LanguageLevel, Localized> = {
  none: {
    en: 'None',
    de: 'Keine',
    fr: 'Aucune',
    pl: 'Brak',
    cs: 'Žádná',
  },
  basic: {
    en: 'Basic',
    de: 'Grundkenntnisse',
    fr: 'Notions',
    pl: 'Podstawowa',
    cs: 'Základní',
  },
  good: {
    en: 'Good',
    de: 'Gut',
    fr: 'Bonnes',
    pl: 'Dobra',
    cs: 'Dobrá',
  },
  fluent: {
    en: 'Fluent',
    de: 'Fließend',
    fr: 'Courant',
    pl: 'Płynna',
    cs: 'Plynulá',
  },
  native: {
    en: 'Native',
    de: 'Muttersprache',
    fr: 'Langue maternelle',
    pl: 'Język ojczysty',
    cs: 'Rodný jazyk',
  },
};

export function isLanguageLevel(value: unknown): value is LanguageLevel {
  return LANGUAGE_LEVELS.includes(value as LanguageLevel);
}

/** A level's position on the scale, -1 for none given. */
export function languageLevelRank(level: LanguageLevel | undefined): number {
  return level ? LANGUAGE_LEVELS.indexOf(level) : -1;
}

/** Whether someone speaks the language at `level` or better. */
export function speaksLanguage(
  skills: LanguageSkills | null | undefined,
  language: string,
  level: LanguageLevel = CONVERSATIONAL_LEVEL,
): boolean {
  return languageLevelRank(skills?.[language]) >= languageLevelRank(level);
}

/**
 * The languages someone speaks at `level` or better, among `languages` when
 * given.
 */
export function spokenLanguages(
  skills: LanguageSkills | null | undefined,
  languages?: readonly string[],
  level: LanguageLevel = CONVERSATIONAL_LEVEL,
): string[] {
  const asked = languages ?? Object.keys(skills ?? {});

  return asked.filter((language) => speaksLanguage(skills, language, level));
}

/**
 * An answer as stored: known languages with known levels only, `null` when
 * none is left. Answers are input like any other, so nothing else is kept.
 */
export function normalizeLanguageSkills(value: unknown): LanguageSkills | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }

  const entries = Object.entries(value as Record<string, unknown>).filter(
    ([language, level]) => isLanguageCode(language) && isLanguageLevel(level),
  );

  return entries.length > 0
    ? (Object.fromEntries(entries) as LanguageSkills)
    : null;
}
