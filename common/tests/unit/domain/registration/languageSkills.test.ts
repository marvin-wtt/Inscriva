import { describe, expect, it } from 'vitest';
import {
  normalizeLanguageSkills,
  speaksLanguage,
  spokenLanguages,
} from '../../../../src/domain/registration/index.js';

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
