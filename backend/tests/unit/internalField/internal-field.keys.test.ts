import { describe, expect, it } from 'vitest';
import { uniqueKey } from '#app/internalField/internal-field.keys';

const key = (label: Record<string, string>, taken: string[] = []) =>
  uniqueKey(label, taken, 'field');

describe('uniqueKey', () => {
  it.each([
    ['Arrived', 'arrived'],
    ['Paid in cash?', 'paid_in_cash'],
    ['Große Größe', 'grosse_grosse'],
    ['Łóżko nr 5', 'lozko_nr_5'],
    ['2nd bus', 'nd_bus'],
    ['名前', 'field'],
    ['???', 'field'],
  ])('names "%s" %s', (label, expected) => {
    expect(key({ default: label })).toBe(expected);
  });

  it('prefers the English text', () => {
    expect(key({ de: 'Angekommen', en: 'Arrived' })).toBe('arrived');
  });

  it('counts up past taken keys, whatever their case or accents', () => {
    expect(key({ default: 'Bus' }, ['Büs', 'BUS_2'])).toBe('bus_3');
  });

  it('stays short', () => {
    expect(key({ default: 'a '.repeat(200) }).length).toBeLessThanOrEqual(40);
  });
});
