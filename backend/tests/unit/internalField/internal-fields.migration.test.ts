import { describe, expect, it } from 'vitest';
import {
  fieldsOf,
  renameInEmail,
  renameInTable,
  storedValues,
  withoutLegacyVariables,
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
      {
        name: 'bus',
        key: 'bus',
        type: 'TEXT',
        label: { en: 'Bus', de: 'Bus' },
      },
      { name: 'scan', key: 'scan', type: 'FILE', label: { default: 'Scan' } },
    ]);
  });

  it('names fields only registrations have by their key', () => {
    expect(
      fieldsOf([], { values: new Set(['Seat no']), files: new Set(['pass']) }),
    ).toEqual([
      {
        name: 'Seat no',
        key: 'Seat no',
        type: 'TEXT',
        label: { default: 'Seat no' },
      },
      { name: 'pass', key: 'pass', type: 'FILE', label: { default: 'pass' } },
    ]);
  });

  it('survives columns without a usable label', () => {
    expect(
      fieldsOf(
        [table(0, [{ field: 'customData.a', label: { en: ' ' } }])],
        none,
      ),
    ).toEqual([{ name: 'a', key: 'a', type: 'TEXT', label: { default: 'a' } }]);
  });

  /** The new key of each name that is used for a text. */
  const keysOf = (...names: string[]) =>
    fieldsOf([], { values: new Set(names), files: new Set() }).map(
      ({ key }) => key,
    );

  it('gives a name with a dot a new key, keeping it as the label', () => {
    expect(
      fieldsOf([table(0, [{ field: 'customData.bus.seat' }])], none),
    ).toEqual([
      {
        name: 'bus.seat',
        key: 'bus_seat',
        type: 'TEXT',
        label: { default: 'bus.seat' },
      },
    ]);
  });

  it('keeps a usable name before one that has to change', () => {
    expect(keysOf('bus.seat', 'bus_seat')).toEqual(['bus_seat_2', 'bus_seat']);
  });

  it('tells apart names the database takes for the same', () => {
    expect(keysOf('Scan', 'scan', 'scan ', 'scán')).toEqual([
      'Scan',
      'scan_2',
      'scan_3',
      'scán_4',
    ]);
  });

  it('tells apart a text and a file of one name', () => {
    expect(
      fieldsOf([], { values: new Set(['a']), files: new Set(['a']) }).map(
        ({ type, key }) => [type, key],
      ),
    ).toEqual([
      ['TEXT', 'a'],
      ['FILE', 'a_2'],
    ]);
  });

  it('shortens a name too long for a key', () => {
    expect(keysOf('a'.repeat(300))[0]!.length).toBeLessThanOrEqual(191);
  });

  const renamed = fieldsOf([], {
    values: new Set(['bus.seat', 'bus', 'Bus']),
    files: new Set(),
  }).filter(({ name, key }) => name !== key);

  it('points columns and conditions to the new keys', () => {
    expect(
      renameInTable(
        {
          title: 'x',
          filter: "{customData.bus.seat} = '4' and {customData.bus} notempty",
          columns: [
            {
              field: 'customData.bus.seat',
              hideIf: '{ customData.bus.seat } empty',
            },
            { field: 'customData.bus', showIf: null },
            { field: 'data.bus.seat' },
          ],
        },
        renamed,
      ),
    ).toEqual({
      title: 'x',
      filter: "{customData.bus_seat} = '4' and {customData.bus} notempty",
      columns: [
        { field: 'customData.bus_seat', hideIf: '{customData.bus_seat} empty' },
        { field: 'customData.bus', showIf: null },
        { field: 'data.bus.seat' },
      ],
    });
  });

  it('writes conditions in the older syntax as the app reads them', () => {
    const converted = withoutLegacyVariables({
      title: 'Costs $5',
      filter: "$customData.bus.seat = '4' and {status} = 'ACCEPTED'",
      columns: [{ field: 'data.a', label: '$a', showIf: '$data.a == true' }],
    });

    expect(converted).toEqual({
      title: 'Costs $5',
      filter: "{customData.bus.seat} = '4' and {status} = 'ACCEPTED'",
      columns: [{ field: 'data.a', label: '$a', showIf: '{data.a} == true' }],
    });
    // A renamed field in it is then found too.
    expect(renameInTable(converted, renamed)).toMatchObject({
      filter: "{customData.bus_seat} = '4' and {status} = 'ACCEPTED'",
    });
    expect(withoutLegacyVariables({ title: 'x' })).toEqual({ title: 'x' });
  });

  it('points placeholders in emails to the new keys', () => {
    expect(
      renameInEmail(
        '{{registration.customData.bus.seat}} {{ registration.customData.[Bus] }} {{#if registration.customData.bus}}x{{/if}} {{registration.data.bus.seat}}',
        renamed,
      ),
    ).toBe(
      '{{registration.customData.bus_seat}} {{ registration.customData.Bus_2 }} {{#if registration.customData.bus}}x{{/if}} {{registration.data.bus.seat}}',
    );
  });

  it('reads nested values by name and drops empty ones, not false or zero', () => {
    expect(
      storedValues({
        a: '',
        b: null,
        c: 0,
        d: false,
        bus: { seat: '4', no: '' },
      }),
    ).toEqual({ c: 0, d: false, 'bus.seat': '4' });
  });
});
