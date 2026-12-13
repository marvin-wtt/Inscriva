import { describe, expect, it } from 'vitest';
import {
  groupLanguages,
  primaryLanguage,
} from '../../../src/utils/languages.js';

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
