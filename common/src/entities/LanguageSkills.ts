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
