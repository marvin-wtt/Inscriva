import { describe, expect, it } from 'vitest';
import { phoneNumberRanges } from './phoneLinks';

describe('phoneNumberRanges', () => {
  it('finds national numbers in the event country', () => {
    const text = 'Bus driver Tom: 0151 23456789, until 18:00';
    const [range] = phoneNumberRanges(text, 'de');

    expect(range?.href).toBe('tel:+4915123456789');
    expect(text.slice(range?.from, range?.to)).toBe('0151 23456789');
  });

  it('finds international numbers without a country', () => {
    expect(phoneNumberRanges('Hostel +33 1 42 68 53 00')).toHaveLength(1);
  });

  it('leaves dates, times and counts alone', () => {
    expect(
      phoneNumberRanges('15.12.2026, 08:00, 26 people, room 104', 'de'),
    ).toEqual([]);
  });
});
