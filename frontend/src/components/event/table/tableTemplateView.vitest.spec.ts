import { describe, expect, it } from 'vitest';
import type { Registration } from '@inscriva/common/entities';
import type { CTableTemplate } from '@/types/CTableTemplate';
import {
  cardFields,
  listEntries,
  templateColumns,
  templateFilter,
  templateRenderers,
} from '@/components/event/table/tableTemplateView';

function registration(
  status: string,
  role: string | null = null,
  data: Record<string, unknown> = {},
): Registration {
  return {
    status,
    data,
    computedData: { role },
  } as unknown as Registration;
}

function template(overrides: Partial<CTableTemplate> = {}): CTableTemplate {
  return {
    id: 't',
    title: { default: 'T' },
    columns: [],
    ...overrides,
  } as CTableTemplate;
}

describe('templateFilter', () => {
  it('includes everyone without filters', () => {
    expect(templateFilter(template())(registration('PENDING'))).toBe(true);
  });

  it('keeps the statuses a template lists', () => {
    const includes = templateFilter(template({ filterStatus: ['ACCEPTED'] }));

    expect(includes(registration('ACCEPTED'))).toBe(true);
    expect(includes(registration('PENDING'))).toBe(false);
  });

  it('leaves out the roles a template lists, a missing role as a participant', () => {
    const includes = templateFilter(template({ filterRoles: ['counselor'] }));

    expect(includes(registration('ACCEPTED', 'counselor'))).toBe(false);
    expect(includes(registration('ACCEPTED', null))).toBe(true);

    const noParticipants = templateFilter(
      template({ filterRoles: ['participant'] }),
    );
    expect(noParticipants(registration('ACCEPTED', null))).toBe(false);
  });

  it('applies the filter expression and a local predicate', () => {
    const includes = templateFilter(
      template({
        filter: '{data.age} > 10',
        localFilter: (r) => r.status !== 'WAITLISTED',
      }),
    );

    expect(includes(registration('ACCEPTED', null, { age: 12 }))).toBe(true);
    expect(includes(registration('ACCEPTED', null, { age: 8 }))).toBe(false);
    expect(includes(registration('WAITLISTED', null, { age: 12 }))).toBe(false);
  });
});

describe('templateColumns', () => {
  const columns = [
    { name: 'name', field: 'name', fieldName: 'name', label: {} },
    {
      name: 'group',
      field: 'group',
      fieldName: 'group',
      source: 'meta',
      label: {},
    },
  ] as CTableTemplate['columns'];

  it('adds the index and action columns', () => {
    const names = templateColumns(
      template({ columns, indexed: true }),
      true,
    ).map((column) => column.name);

    expect(names).toEqual(['_index', 'name', 'group', '_action']);
  });

  it('drops the group column for a single group', () => {
    const names = templateColumns(
      template({ columns, actions: false }),
      false,
    ).map((column) => column.name);

    expect(names).toEqual(['name']);
  });

  it('leaves the template untouched', () => {
    const source = template({ columns, indexed: true });
    templateColumns(source, true);

    expect(source.columns).toHaveLength(2);
  });
});

describe('templateRenderers', () => {
  it('renders a purged column always, as a single value', () => {
    const renderers = templateRenderers([
      {
        name: 'allergies',
        field: 'data.allergies',
        fieldName: 'data.allergies',
        label: {},
        purged: true,
        isArray: true,
        hideIf: '{data.allergies} empty',
      },
    ]);
    const renderer = renderers.get('allergies');

    expect(renderer?.isArray()).toBe(false);
    expect(renderer?.isVisible({})).toBe(true);
  });
});

describe('cardFields', () => {
  function column(
    name: string,
    fieldName: string,
    extra: Partial<CTableTemplate['columns'][number]> = {},
  ): CTableTemplate['columns'][number] {
    return {
      name,
      field: fieldName,
      fieldName,
      label: {},
      isArray: fieldName.includes('*'),
      ...extra,
    };
  }

  const shape = (fields: ReturnType<typeof cardFields>) =>
    fields.map((field) =>
      field.kind === 'single'
        ? field.column.name
        : field.columns.map((c) => c.name),
    );

  const contact = column('contact', 'data.emergency_contacts.*.description');
  const phone = column('phone', 'data.emergency_contacts.*.phone_number');
  const age = column('age', 'data.age', { isArray: false });

  it('joins neighbours reading one list', () => {
    expect(shape(cardFields([age, contact, phone]))).toEqual([
      'age',
      ['contact', 'phone'],
    ]);
  });

  it('keeps columns apart when another stands between them', () => {
    expect(shape(cardFields([contact, age, phone]))).toEqual([
      'contact',
      'age',
      'phone',
    ]);
  });

  it('leaves a single list column alone', () => {
    expect(shape(cardFields([phone]))).toEqual(['phone']);
  });

  it('keeps neighbouring lists apart', () => {
    const guardian = column('guardian', 'data.guardian.*.first_name');

    expect(shape(cardFields([contact, phone, guardian]))).toEqual([
      ['contact', 'phone'],
      'guardian',
    ]);
  });

  it('groups by the outer list of nested ones', () => {
    const nested = column('nested', 'data.emergency_contacts.*.numbers.*.n');

    expect(shape(cardFields([contact, nested]))).toEqual([
      ['contact', 'nested'],
    ]);
  });

  it('never groups a column without the array flag or a purged one', () => {
    const flat = column('flat', 'data.emergency_contacts.*.description', {
      isArray: false,
    });
    const purged = column('purged', 'data.emergency_contacts.*.phone_number', {
      purged: true,
    });

    expect(shape(cardFields([contact, flat, purged]))).toEqual([
      'contact',
      'flat',
      'purged',
    ]);
  });
});

describe('listEntries', () => {
  const field = {
    kind: 'list' as const,
    list: 'data.contacts.*',
    columns: [
      { name: 'name', fieldName: 'data.contacts.*.name' },
      { name: 'languages', fieldName: 'data.contacts.*.languages' },
      { name: 'phone', fieldName: 'data.contacts.*.phone' },
    ] as CTableTemplate['columns'],
  };

  it('keeps every value with its entry, list answers and gaps included', () => {
    const row = {
      data: {
        contacts: [
          { name: 'Mother', languages: ['de', 'fr'], phone: '+49 1' },
          { name: 'Father', phone: '+49 2' },
        ],
      },
    };

    expect(listEntries(field, row)).toEqual([
      ['Mother', ['de', 'fr'], '+49 1'],
      ['Father', undefined, '+49 2'],
    ]);
  });

  it('has no entries without a list', () => {
    expect(listEntries(field, { data: {} })).toEqual([]);
  });
});
