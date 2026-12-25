import { describe, expect, it } from 'vitest';
import type { InternalField } from '@inscriva/common/entities';
import { internalValueText } from './internalFieldValue';

const format = {
  translate: (value: unknown) => (value as { default: string }).default,
  yesLabel: 'Yes',
  date: (date: string) => `on ${date}`,
};

function text(field: Partial<InternalField>, value: unknown) {
  return internalValueText(field as InternalField, value, format);
}

describe('internalValueText', () => {
  it.each([
    ['CHECKBOX', true, 'Yes'],
    ['CHECKBOX', undefined, ''],
    ['TEXT', 'cash', 'cash'],
    ['NUMBER', 0, '0'],
    ['DATE', '2026-07-01', 'on 2026-07-01'],
    ['DATE', null, ''],
  ] as const)('writes a %s of %s as "%s"', (type, value, expected) => {
    expect(text({ type }, value)).toBe(expected);
  });

  it("writes a choice's label, or the raw value of a missing option", () => {
    const choice = {
      type: 'CHOICE' as const,
      options: [{ value: 'a', label: { default: 'Bus A' } }],
    };

    expect(text(choice, 'a')).toBe('Bus A');
    expect(text(choice, 'b')).toBe('b');
  });
});
