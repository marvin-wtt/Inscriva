import { describe, expect, it } from 'vitest';
import { withoutRandomOrder } from '../../../prisma/migrations/20261210130000_no_random_choice_order/migration.js';

describe('data migration: no_random_choice_order', () => {
  it('drops a random choice order anywhere in the form', () => {
    const form = {
      pages: [
        {
          elements: [
            { type: 'radiogroup', name: 'a', choicesOrder: 'random' },
            {
              type: 'paneldynamic',
              name: 'kids',
              templateElements: [
                { type: 'checkbox', name: 'b', choicesOrder: 'random' },
              ],
            },
          ],
        },
      ],
    };

    expect(JSON.stringify(withoutRandomOrder(form))).not.toContain(
      'choicesOrder',
    );
  });

  it('keeps a defined order and texts that say random', () => {
    const form = {
      elements: [
        { type: 'dropdown', name: 'a', choicesOrder: 'asc' },
        { type: 'text', name: 'random', title: 'random' },
      ],
    };

    expect(withoutRandomOrder(form)).toEqual(form);
  });
});
