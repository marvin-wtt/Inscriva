import { describe, expect, it } from 'vitest';
import { choiceListFields } from '../../../src/form/index.js';

describe('choiceListFields', () => {
  it('lists the choice questions that store several answers', () => {
    const choices = ['a', 'b'];

    expect(
      choiceListFields({
        elements: [
          { type: 'checkbox', name: 'tags', choices },
          { type: 'radiogroup', name: 'one', choices },
          { type: 'file', name: 'files' },
          {
            type: 'paneldynamic',
            name: 'kids',
            templateElements: [{ type: 'ranking', name: 'order', choices }],
          },
        ],
      }),
    ).toEqual(['tags.*', 'kids.*.order.*']);
  });
});
