import { describe, expect, it } from 'vitest';
import {
  isRenderableTemplate,
  MessageTemplateReferenceChecker,
} from '../../../src/message-template/index.js';
import { SPECIAL_CATEGORY_DATA_KEYS } from '../../../src/privacy/index.js';

const sensitive = [...SPECIAL_CATEGORY_DATA_KEYS][0];

const form = {
  elements: [
    { type: 'text', name: 'first_name' },
    { type: 'text', name: 'bus-stop' },
    { type: 'text', name: 'größe' },
    { type: 'radiogroup', name: 'diet', choices: ['meat', 'vegan'] },
    { type: 'radiogroup', name: 'open', choices: ['a'], showOtherItem: true },
    { type: 'checkbox', name: 'tags', choices: ['x', 'y'] },
    { type: 'text', name: 'allergies', privacyCategory: sensitive },
    {
      type: 'dropdown',
      name: 'job',
      eventDataType: 'role',
      choices: ['participant', 'counselor'],
    },
    {
      type: 'paneldynamic',
      name: 'kids',
      templateElements: [
        { type: 'text', name: 'name' },
        { type: 'text', name: 'meds', privacyCategory: sensitive },
      ],
    },
  ],
};

const choice = (values: string[]) =>
  values.map((value) => ({ value, label: { default: value } }));

const checker = new MessageTemplateReferenceChecker(form, [
  { key: 'arrived', type: 'CHECKBOX', options: null, privacyCategory: null },
  {
    key: 'bus',
    type: 'CHOICE',
    options: choice(['north', 'south']),
    privacyCategory: null,
  },
  { key: 'meds', type: 'TEXT', options: null, privacyCategory: sensitive },
  { key: 'scan', type: 'FILE', options: null, privacyCategory: null },
]);
const check = (source: string) => checker.checkSource(source);

describe('MessageTemplateReferenceChecker', () => {
  it.each([
    'Plain text',
    '{{ registration.data.first_name }}',
    '{{ registration.data.bus-stop }}',
    '{{ registration.data.größe }}',
    '{{ registration.data.tags.[0] }}',
    '{{ registration.data.kids.[0].name }}',
    '{{ registration.data.open-Comment }}',
    '{{ registration.computedData.emails.[0] }}',
    '{{#if registration.computedData.emails.length}}x{{/if}}',
    '{{ registration.customData.arrived }}',
    '{{#if (eq registration.values.customData.bus "north")}}x{{/if}}',
    // Not offered any more, but still rendered.
    '{{ event.price }}',
    '{{{ @root.event.name }}}',
    '{{#if (eq registration.values.data.diet "vegan")}}x{{else}}y{{/if}}',
    '{{#if (gt registration.price 0)}}x{{/if}}',
    '{{#if (eq registration.values.role "counselor")}}x{{/if}}',
    // Labels depend on the language, so they are not compared.
    '{{#if (eq registration.data.diet "Vegan")}}x{{/if}}',
    // Relative to the block.
    '{{#each registration.data.kids}}{{ name }}{{ @index }}{{/each}}',
    '{{#with event}}{{ name }}{{/with}}',
  ])('accepts %s', (source) => {
    expect(check(source)).toEqual([]);
  });

  it('reports fields the form does not have, printed or tested', () => {
    const issue = [{ code: 'field/unknown', field: 'gone' }];

    expect(check('{{ registration.data.gone }}')).toEqual(issue);
    expect(check('{{#unless registration.data.gone}}x{{/unless}}')).toEqual(
      issue,
    );
    expect(
      check('{{#if (eq registration.values.data.gone "a")}}x{{/if}}'),
    ).toEqual(issue);
    expect(check('<a href="{{ registration.data.gone }}">x</a>')).toEqual(
      issue,
    );
    expect(
      check('{{#if event.name}}{{else if registration.data.gone}}x{{/if}}'),
    ).toEqual(issue);
  });

  it('reports the path and the else branch of a block that moves the context', () => {
    expect(
      check(
        '{{#each registration.data.a}}{{ x }}{{else}}{{ registration.data.b }}{{/each}}',
      ),
    ).toEqual([
      { code: 'field/unknown', field: 'a' },
      { code: 'field/unknown', field: 'b' },
    ]);
  });

  it('reports a variable with a fallback once', () => {
    expect(
      check(
        '{{#if registration.data.gone}}{{ registration.data.gone }}{{else}}x{{/if}}',
      ),
    ).toHaveLength(1);
  });

  it('reports variables no mail has', () => {
    expect(check('{{ event.nmae }}')).toEqual([
      { code: 'variable/unknown', path: 'event.nmae' },
    ]);
  });

  it('reports sensitive answers, nested ones included', () => {
    expect(check('{{ registration.data.allergies }}')).toEqual([
      { code: 'field/sensitive', field: 'allergies' },
    ]);
    expect(check('{{ registration.data.kids.[0].meds }}')).toEqual([
      { code: 'field/sensitive', field: 'kids.0.meds' },
    ]);
  });

  it('reports internal fields that are missing, sensitive or a file', () => {
    expect(check('{{ registration.customData.gone }}')).toEqual([
      { code: 'internalField/unknown', field: 'gone' },
    ]);
    expect(check('{{ registration.customData.scan }}')).toEqual([
      { code: 'internalField/unknown', field: 'scan' },
    ]);
    expect(check('{{ registration.customData.meds }}')).toEqual([
      { code: 'field/sensitive', field: 'meds' },
    ]);
    expect(
      check('{{#if (eq registration.values.customData.bus "west")}}x{{/if}}'),
    ).toEqual([{ code: 'value/unknown', field: 'bus', value: 'west' }]);
  });

  it('reports compared values no choice stores', () => {
    expect(
      check('{{#if (ne registration.values.data.diet "fish")}}x{{/if}}'),
    ).toEqual([{ code: 'value/unknown', field: 'diet', value: 'fish' }]);
    expect(
      check('{{#if (eq registration.values.role "cook")}}x{{/if}}'),
    ).toEqual([{ code: 'value/unknown', field: 'role', value: 'cook' }]);
  });

  it("compares roles with the built-in role question's choices", () => {
    const roles = new MessageTemplateReferenceChecker(
      {
        elements: [{ type: 'role', name: 'role', eventDataType: 'role' }],
      },
      [],
    );
    const source = (role: string) =>
      `{{#if (eq registration.values.role "${role}")}}x{{/if}}`;

    expect(roles.checkSource(source('counselor'))).toEqual([]);
    expect(roles.checkSource(source('cook'))).toHaveLength(1);
  });

  it.each([
    '{{#if event.name}}x',
    '{{ event.name',
    '{{ event name }}',
    '{{#if}}x{{/if}}',
    '{{> partial }}',
    // Helpers, not variables: they throw when rendered.
    '{{if}}',
    '{{each}}',
    '{{#if (with)}}x{{/if}}',
    // Prints "true" in place of its content.
    '{{#eq event.name "x"}}y{{/eq}}',
  ])('reports %s as invalid', (source) => {
    expect(check(source)).toEqual([{ code: 'syntax/invalid' }]);
    expect(isRenderableTemplate(source)).toBe(false);
  });

  it('knows every question that shares a stored name', () => {
    const shared = new MessageTemplateReferenceChecker(
      {
        elements: [
          {
            type: 'dropdown',
            name: 'a',
            valueName: 'stop',
            choices: ['berlin'],
          },
          {
            type: 'dropdown',
            name: 'b',
            valueName: 'stop',
            choices: ['paris'],
            showOtherItem: true,
          },
          { type: 'text', name: 'c', valueName: 'note' },
          {
            type: 'text',
            name: 'd',
            valueName: 'note',
            privacyCategory: sensitive,
          },
        ],
      },
      [],
    );
    const compare = (value: string) =>
      `{{#if (eq registration.values.data.stop "${value}")}}x{{/if}}`;

    expect(shared.checkSource(compare('berlin'))).toEqual([]);
    expect(shared.checkSource(compare('paris'))).toEqual([]);
    expect(shared.checkSource(compare('rome'))).toHaveLength(1);
    expect(shared.checkSource('{{ registration.data.stop-Comment }}')).toEqual(
      [],
    );
    expect(shared.checkSource('{{ registration.data.note }}')).toEqual([
      { code: 'field/sensitive', field: 'note' },
    ]);
  });

  // Trying each index as itself and as `*` doubled the work per key.
  it('reads a path of many indexes in no time', () => {
    const indexes = '.[0]'.repeat(500);

    expect(check(`{{ registration.data.tags${indexes} }}`)).toHaveLength(1);
    expect(isRenderableTemplate(`{{ a${indexes} }}`)).toBe(true);
  });

  it('counts a template with unknown references as renderable', () => {
    expect(isRenderableTemplate('{{ registration.data.gone }}')).toBe(true);
  });

  it('checks subject and body, each issue once', () => {
    const text = '{{ registration.data.gone }}';

    expect(checker.check({ subject: text, body: text })).toHaveLength(1);
  });
});
