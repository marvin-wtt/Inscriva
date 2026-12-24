import { describe, expect, it } from 'vitest';
import {
  type InternalFieldValueRules,
  validateInternalValues,
  withoutInternalValues,
} from '#app/registration/registration.internalFields';
import type { InternalFieldType } from '@inscriva/common/entities';

function field(
  key: string,
  type: InternalFieldType,
  overrides: Partial<InternalFieldValueRules> = {},
): InternalFieldValueRules {
  return {
    key,
    type,
    label: { default: key },
    options: null,
    privacyCategory: null,
    archivedAt: null,
    ...overrides,
  };
}

const fields = [
  field('arrived', 'CHECKBOX'),
  field('note', 'TEXT'),
  field('bus', 'CHOICE', {
    options: [{ value: 'north', label: { default: 'North' } }],
  }),
  field('seat', 'NUMBER'),
  field('left', 'DATE'),
  field('scan', 'FILE'),
  field('meds', 'TEXT', { privacyCategory: 'health' }),
  field('photo', 'FILE', { privacyCategory: 'health' }),
  field('old', 'TEXT', { archivedAt: new Date() }),
];

const values = (customData: Record<string, unknown>) =>
  validateInternalValues(fields, { customData }).customData;

describe('validateInternalValues', () => {
  it.each([
    ['arrived', true],
    ['note', ' two  bags\n'],
    ['bus', 'north'],
    ['seat', 4.5],
    ['left', '2027-07-12'],
  ])('takes a fitting value of %s', (key, value) => {
    expect(values({ [key]: value })).toEqual({ [key]: value });
  });

  it.each([
    ['arrived', 'yes'],
    ['note', 5],
    ['note', { nested: true }],
    ['bus', 'west'],
    ['seat', '4'],
    ['left', '2027-02-30'],
    ['scan', '01HZZZZZZZZZZZZZZZZZZZZZZZ'],
    ['gone', 'x'],
    ['old', 'x'],
    // Not even cleared: archived values stay as they are.
    ['old', null],
  ])('refuses %s = %j', (key, value) => {
    expect(() => values({ [key]: value })).toThrowError(
      expect.objectContaining({ statusCode: 400 }) as Error,
    );
  });

  it('stores no empty values', () => {
    expect(values({ arrived: false, note: '  ', seat: null })).toEqual({
      arrived: null,
      note: null,
      seat: null,
    });
  });

  it('takes files only for file fields', () => {
    const id = '01HZZZZZZZZZZZZZZZZZZZZZZZ';

    expect(
      validateInternalValues(fields, { customFiles: { scan: id } }).customFiles,
    ).toEqual({ scan: id });
    expect(() =>
      validateInternalValues(fields, { customFiles: { note: id } }),
    ).toThrow();
  });

  it('knows sensitive entries from clearing them', () => {
    const sensitive = (changes: Parameters<typeof validateInternalValues>[1]) =>
      validateInternalValues(fields, changes).sensitive;

    expect(sensitive({ customData: { meds: 'x' } })).toBe(true);
    expect(sensitive({ customFiles: { photo: 'id' } })).toBe(true);
    expect(sensitive({ customData: { meds: null, note: 'x' } })).toBe(false);
  });
});

describe('withoutInternalValues', () => {
  it('drops the values of the given fields only', () => {
    expect(
      withoutInternalValues({ meds: 'x', note: 'y' }, [{ key: 'meds' }]),
    ).toEqual({ note: 'y' });
  });

  it('says when there was nothing to drop', () => {
    expect(withoutInternalValues({ note: 'y' }, [{ key: 'meds' }])).toBeNull();
    expect(withoutInternalValues(null, [{ key: 'meds' }])).toBeNull();
  });
});
