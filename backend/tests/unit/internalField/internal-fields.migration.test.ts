import { describe, expect, it } from 'vitest';
import {
  fieldsOf,
  withoutEmptyValues,
} from '../../../prisma/migrations/20261224120000_internal_fields/migration.js';

const table = (order: number, columns: object[]) => ({ order, columns });
const none = { values: new Set<string>(), files: new Set<string>() };

describe('internal fields migration', () => {
  it('takes the label from the first table a field is in', () => {
    const fields = fieldsOf(
      [
        table(2, [{ field: 'customData.bus', label: { en: 'Later' } }]),
        table(1, [
          { field: 'data.name', label: { en: 'Name' } },
          { field: 'customData.bus', label: { en: 'Bus', de: 'Bus' } },
          { field: 'customFiles.scan', label: { default: 'Scan' } },
        ]),
      ],
      none,
    );

    expect(fields).toEqual([
      { key: 'bus', type: 'TEXT', label: { en: 'Bus', de: 'Bus' } },
      { key: 'scan', type: 'FILE', label: { default: 'Scan' } },
    ]);
  });

  it('names fields only registrations have by their key', () => {
    expect(
      fieldsOf([], { values: new Set(['Seat no']), files: new Set(['pass']) }),
    ).toEqual([
      { key: 'Seat no', type: 'TEXT', label: { default: 'Seat no' } },
      { key: 'pass', type: 'FILE', label: { default: 'pass' } },
    ]);
  });

  it('survives columns without a usable label', () => {
    expect(
      fieldsOf(
        [table(0, [{ field: 'customData.a', label: { en: ' ' } }])],
        none,
      ),
    ).toEqual([{ key: 'a', type: 'TEXT', label: { default: 'a' } }]);
  });

  it('stops on names it cannot take over', () => {
    expect(() =>
      fieldsOf([table(0, [{ field: 'customData.a.b' }])], none),
    ).toThrow(/dot/);
    expect(() =>
      fieldsOf([], { values: new Set(['a']), files: new Set(['a']) }),
    ).toThrow(/text and for a file/);
  });

  it('drops empty values, not false or zero', () => {
    expect(withoutEmptyValues({ a: '', b: null, c: 0, d: false })).toEqual({
      c: 0,
      d: false,
    });
  });
});
