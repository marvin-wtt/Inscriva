import { describe, expect, it } from 'vitest';
import { uncoveredQuestions } from '../../../src/form/index.js';
import type { TableColumnTemplate } from '../../../src/entities/index.js';

const form = {
  pages: [
    {
      name: 'p1',
      title: 'Participant',
      elements: [
        {
          type: 'text',
          name: 'first_name',
          title: 'First name',
          eventDataType: 'first_name',
        },
        { type: 'text', name: 'nickname', title: 'Nickname' },
        { type: 'boolean', name: 'swim', title: 'Can swim' },
        {
          type: 'paneldynamic',
          name: 'contacts',
          title: 'Contacts',
          templateElements: [
            { type: 'text', name: 'description', title: 'Who' },
            { type: 'text', name: 'phone', title: 'Phone' },
          ],
        },
        { type: 'html', name: 'notice', html: '<p>Read me</p>' },
        { type: 'expression', name: 'age', expression: '1' },
        { type: 'signaturepad', name: 'signature', title: 'Signature' },
        {
          type: 'boolean',
          name: 'photos',
          title: 'Photos',
          privacyConsent: true,
        },
        {
          type: 'boolean',
          name: 'rules',
          title: 'I accept the rules',
          requireTrue: true,
        },
        {
          type: 'text',
          name: 'statement',
          title: 'Statement',
          keepAsProof: true,
        },
        { type: 'text', name: 'internal', title: 'Internal', visible: false },
        {
          type: 'text',
          name: 'conditional',
          title: 'Conditional',
          visible: false,
          visibleIf: '{swim} = true',
        },
      ],
    },
  ],
};

const column = (field: string): TableColumnTemplate => ({
  name: field,
  label: { default: field },
  field,
});

const paths = (templates: { columns: TableColumnTemplate[] }[]) =>
  uncoveredQuestions(form, templates).map(({ path }) => path);

describe('uncoveredQuestions', () => {
  it('names every answered question when no template exists', () => {
    expect(paths([])).toEqual([
      'first_name',
      'nickname',
      'swim',
      'contacts.*',
      'statement',
      'conditional',
    ]);
  });

  it('leaves out what needs no table', () => {
    const result = paths([]);

    expect(result).not.toContain('notice');
    expect(result).not.toContain('age');
    expect(result).not.toContain('signature');
    expect(result).not.toContain('photos');
    expect(result).not.toContain('rules');
    expect(result).not.toContain('internal');
  });

  it('counts a question any template shows', () => {
    expect(
      paths([
        { columns: [column('data.nickname')] },
        { columns: [column('data.swim')] },
      ]),
    ).toEqual(['first_name', 'contacts.*', 'statement', 'conditional']);
  });

  it('counts a tagged question through its computed field', () => {
    expect(paths([{ columns: [column('computedData.firstName')] }])).toEqual([
      'nickname',
      'swim',
      'contacts.*',
      'statement',
      'conditional',
    ]);
  });

  it('names the questions of a list that some column shows', () => {
    expect(paths([{ columns: [column('data.contacts.*.phone')] }])).toEqual([
      'first_name',
      'nickname',
      'swim',
      'contacts.*.description',
      'statement',
      'conditional',
    ]);
  });

  it('counts a whole list through a column of it', () => {
    expect(paths([{ columns: [column('data.contacts')] }])).not.toContain(
      'contacts.*.description',
    );
  });

  it('matches by key, not by text', () => {
    const result = paths([{ columns: [column('data.nick')] }]);

    expect(result).toContain('nickname');
  });

  it('labels a question under its page, without wildcards', () => {
    const description = uncoveredQuestions(form, [
      { columns: [column('data.contacts.*.phone')] },
    ]).find(({ path }) => path === 'contacts.*.description');

    expect(description?.label).toBe('Participant > Contacts > Who');
  });
});
