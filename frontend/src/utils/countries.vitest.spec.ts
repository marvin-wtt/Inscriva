import { describe, expect, it } from 'vitest';
import {
  browserCountry,
  searchCountries,
  suggestedCountries,
} from '@/utils/countries';

describe('browserCountry', () => {
  it('takes the first language naming a region', () => {
    expect(browserCountry(['de', 'de-AT', 'en-US'])).toBe('at');
  });

  it("falls back to the first language's likeliest region", () => {
    expect(browserCountry(['fr', 'en'])).toBe('fr');
    expect(browserCountry(['cs'])).toBe('cz');
  });

  it('is undefined without a usable language', () => {
    expect(browserCountry([])).toBeUndefined();
    expect(browserCountry(['not a tag!'])).toBeUndefined();
  });
});

describe('suggestedCountries', () => {
  const allowed = ['at', 'cz', 'de', 'fr', 'gb', 'nl', 'pl', 'us'];

  it('lists the selection first, then each candidate once', () => {
    expect(
      suggestedCountries(['fr'], ['de', 'fr', 'de', undefined, 'pl'], allowed),
    ).toEqual(['fr', 'de', 'pl']);
  });

  it('leaves out countries that may not be chosen', () => {
    expect(suggestedCountries(['ch'], ['ch', 'de'], allowed)).toEqual(['de']);
  });

  it('caps the candidates but never the selection', () => {
    const selected = ['at', 'cz'];
    const suggested = suggestedCountries(selected, allowed, allowed);

    expect(suggested.slice(0, 2)).toEqual(selected);
    expect(suggested).toHaveLength(7);
  });
});

describe('searchCountries', () => {
  const codes = ['at', 'cz', 'de', 'fr', 'gb', 'us'];

  it('matches regardless of case and accents', () => {
    expect(searchCountries(codes, 'CESKO', 'cs')).toEqual(['cz']);
  });

  it('matches English names, short names and codes in any locale', () => {
    expect(searchCountries(codes, 'germ', 'de')).toEqual(['de']);
    expect(searchCountries(codes, 'uk', 'de')).toEqual(['gb']);
    expect(searchCountries(codes, 'us', 'en')[0]).toBe('us');
  });

  it('puts names starting with the query before other matches', () => {
    expect(searchCountries(['sa', 'ar', 'de'], 'ar', 'en')).toEqual([
      'ar',
      'sa',
    ]);
  });

  it('lists every country by name for an empty query', () => {
    expect(searchCountries(['fr', 'at', 'de'], ' ', 'en')).toEqual([
      'at',
      'fr',
      'de',
    ]);
  });
});
