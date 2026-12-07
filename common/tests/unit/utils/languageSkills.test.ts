import { describe, expect, it } from 'vitest';
import {
  groupLanguages,
  normalizeLanguageSkills,
  primaryLanguage,
  speaksLanguage,
  spokenLanguages,
} from '../../../src/utils/index.js';

describe('primaryLanguage', () => {
  it.each([
    ['de', 'de'],
    ['gb', 'en'],
    ['cz', 'cs'],
    ['at', 'de'],
    ['CH', 'de'],
  ])('should give %s the language %s', (country, language) => {
    expect(primaryLanguage(country)).toBe(language);
  });

  it('should give no language for no country', () => {
    expect(primaryLanguage('')).toBeUndefined();
  });
});

describe('groupLanguages', () => {
  it('should list each language once, in group order', () => {
    expect(groupLanguages(['fr', 'de', 'at'])).toEqual(['fr', 'de']);
  });
});

describe('normalizeLanguageSkills', () => {
  it('should keep known languages with known levels', () => {
    expect(
      normalizeLanguageSkills({ de: 'native', fr: 'basic', xx: 'good' }),
    ).toEqual({ de: 'native', fr: 'basic' });
  });

  it('should drop unknown levels', () => {
    expect(normalizeLanguageSkills({ de: 'B2' })).toBeNull();
  });

  it.each([null, undefined, 'de', ['de'], {}])(
    'should give null for %j',
    (value) => {
      expect(normalizeLanguageSkills(value)).toBeNull();
    },
  );
});

describe('speaksLanguage', () => {
  const skills = { de: 'native', fr: 'basic', en: 'good' } as const;

  it('should count good and better', () => {
    expect(speaksLanguage(skills, 'de')).toBe(true);
    expect(speaksLanguage(skills, 'en')).toBe(true);
    expect(speaksLanguage(skills, 'fr')).toBe(false);
  });

  it('should not count an unanswered language', () => {
    expect(speaksLanguage(skills, 'pl')).toBe(false);
    expect(speaksLanguage(null, 'de')).toBe(false);
  });

  it('should list the spoken languages among the given', () => {
    expect(spokenLanguages(skills, ['de', 'fr'])).toEqual(['de']);
    expect(spokenLanguages(skills)).toEqual(['de', 'en']);
  });
});
