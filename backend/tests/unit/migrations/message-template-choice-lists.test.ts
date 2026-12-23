import { describe, expect, it } from 'vitest';
import { withWholeChoiceAnswers } from '../../../prisma/migrations/20261223120000_message_template_choice_lists/migration.js';

const form = {
  elements: [
    { type: 'checkbox', name: 'tags', choices: ['a', 'b'] },
    { type: 'file', name: 'files' },
    {
      type: 'paneldynamic',
      name: 'kids',
      templateElements: [
        { type: 'text', name: 'name' },
        { type: 'tagbox', name: 'diet', choices: ['a', 'b'] },
      ],
    },
  ],
};

describe('withWholeChoiceAnswers', () => {
  it.each([
    ['{{ registration.data.tags.[0] }}', '{{ registration.data.tags }}'],
    [
      '{{#if registration.data.tags.[0]}}{{ registration.data.tags.[0] }}{{else}}-{{/if}}',
      '{{#if registration.data.tags}}{{ registration.data.tags }}{{else}}-{{/if}}',
    ],
    [
      '{{ registration.data.kids.[0].diet.[0] }}',
      '{{ registration.data.kids.[0].diet }}',
    ],
  ])('rewrites %s', (source, expected) => {
    expect(withWholeChoiceAnswers(source, form)).toBe(expected);
  });

  it.each([
    '{{ registration.data.kids.[0].name }}',
    '{{ registration.data.files.[0] }}',
    '{{ registration.computedData.emails.[0] }}',
  ])('keeps %s', (source) => {
    expect(withWholeChoiceAnswers(source, form)).toBe(source);
  });
});
