import { describe, expect, it } from 'vitest';
import { formHasFileQuestion } from '@/utils/formHasFileQuestion';

describe('formHasFileQuestion', () => {
  it('finds a file question on a page', () => {
    expect(
      formHasFileQuestion({
        pages: [{ elements: [{ type: 'text' }, { type: 'file' }] }],
      }),
    ).toBe(true);
  });

  it('finds one nested in a dynamic panel', () => {
    expect(
      formHasFileQuestion({
        pages: [
          {
            elements: [
              {
                type: 'paneldynamic',
                templateElements: [
                  { type: 'panel', elements: [{ type: 'file' }] },
                ],
              },
            ],
          },
        ],
      }),
    ).toBe(true);
  });

  it('is false without one', () => {
    expect(
      formHasFileQuestion({ pages: [{ elements: [{ type: 'text' }] }] }),
    ).toBe(false);
    expect(formHasFileQuestion({})).toBe(false);
    expect(formHasFileQuestion(null)).toBe(false);
  });
});
