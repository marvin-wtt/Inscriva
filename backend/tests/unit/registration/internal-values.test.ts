import { describe, expect, it } from 'vitest';
import { printedInternalValues } from '#app/registration/messages/internal-values';
import type { InternalField } from '#generated/prisma/client.js';

const field = (
  key: string,
  type: InternalField['type'],
  overrides: Partial<InternalField> = {},
) =>
  ({
    key,
    type,
    label: { default: key },
    options: null,
    privacyCategory: null,
    archivedAt: null,
    ...overrides,
  }) as InternalField;

const fields = [
  field('arrived', 'CHECKBOX'),
  field('bus', 'CHOICE', {
    options: [{ value: 'n', label: { en: 'North', de: 'Nord' } }],
  }),
  field('left', 'DATE'),
  field('seat', 'NUMBER'),
  field('Travel notes', 'TEXT'),
  field('meds', 'TEXT', { privacyCategory: 'health' }),
  field('scan', 'FILE'),
  field('old', 'TEXT', { archivedAt: new Date() }),
  field('empty', 'TEXT'),
];
const customData = {
  arrived: true,
  bus: 'n',
  left: '2027-07-12',
  seat: 4,
  'Travel notes': 'By train',
  meds: 'Insulin',
  old: 'kept',
  undefinedField: 'x',
};

describe('printedInternalValues', () => {
  it('prints values as the reader sees them', () => {
    const { printed } = printedInternalValues(fields, customData, {
      language: 'de',
      locale: 'de-DE',
    });

    expect(printed).toEqual({
      arrived: 'Ja',
      bus: 'Nord',
      left: '12.07.2027',
      seat: expect.anything() as unknown,
      'Travel notes': 'By train',
      old: 'kept',
    });
    expect(String(printed.seat)).toBe('4');
  });

  it('prints a choice in another language rather than its stored value', () => {
    const { printed } = printedInternalValues(fields, customData, {
      language: 'fr',
      locale: 'fr-FR',
    });

    expect(printed.bus).toBe('North');
  });

  it('keeps stored values for conditions, without sensitive ones', () => {
    const { stored } = printedInternalValues(fields, customData, {
      language: 'en',
      locale: 'en-GB',
    });

    expect(stored).toEqual({
      arrived: true,
      bus: 'n',
      left: '2027-07-12',
      seat: 4,
      'Travel notes': 'By train',
      old: 'kept',
    });
  });

  it('prints nothing without definitions', () => {
    expect(
      printedInternalValues([], customData, { language: 'en', locale: 'en' }),
    ).toEqual({ printed: {}, stored: {} });
  });
});
