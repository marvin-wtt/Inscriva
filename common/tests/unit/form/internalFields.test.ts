import { describe, expect, it } from 'vitest';
import {
  extractFormFields,
  formPrivacyIssues,
  hasInternalValue,
  internalFieldAt,
  internalFieldPath,
  internalFieldsForm,
  sensitiveInternalFields,
  type InternalFieldDefinition,
} from '../../../src/form/index.js';
import { INTERNAL_FIELD_TYPES } from '../../../src/entities/index.js';

function field(
  overrides: Partial<InternalFieldDefinition> = {},
): InternalFieldDefinition {
  return {
    key: 'arrived',
    label: { default: 'Arrived' },
    type: 'CHECKBOX',
    options: null,
    privacyCategory: null,
    ...overrides,
  };
}

describe('internal fields', () => {
  it('reads files and values from different places', () => {
    expect(internalFieldPath(field())).toBe('customData.arrived');
    expect(internalFieldPath(field({ type: 'FILE' }))).toBe(
      'customFiles.arrived',
    );
  });

  it('finds the field behind a path only with the right type', () => {
    const fields = [field()];

    expect(internalFieldAt(fields, 'customData.arrived')).toBe(fields[0]);
    expect(internalFieldAt(fields, 'customFiles.arrived')).toBeUndefined();
    expect(internalFieldAt(fields, 'data.arrived')).toBeUndefined();
  });

  it.each(INTERNAL_FIELD_TYPES)(
    'projects a %s field onto a question',
    (type) => {
      const form = internalFieldsForm([
        field({ type, options: [{ value: 'a', label: { default: 'A' } }] }),
      ]);

      expect(extractFormFields(form)[0]?.label).toContain('Arrived');
    },
  );

  it('carries the special category for the privacy checks', () => {
    const form = internalFieldsForm([
      field({ key: 'meds', type: 'TEXT', privacyCategory: 'health' }),
    ]);

    expect(
      formPrivacyIssues(form, {
        mode: 'builder',
        dataCategories: [],
      } as unknown as Parameters<typeof formPrivacyIssues>[1]).undeclared,
    ).toEqual(['health']);
  });

  it('counts archived fields as sensitive, but not advisory categories', () => {
    const meds = field({ key: 'meds', privacyCategory: 'health' });

    expect(
      sensitiveInternalFields([
        field(),
        meds,
        field({ key: 'diet', privacyCategory: 'dietary' }),
      ]),
    ).toEqual([meds]);
  });

  it('knows whether a registration holds a value', () => {
    const registration = { customData: { arrived: true }, customFiles: {} };

    expect(hasInternalValue(field(), registration)).toBe(true);
    expect(hasInternalValue(field({ type: 'FILE' }), registration)).toBe(false);
    expect(hasInternalValue(field({ key: 'gone' }), registration)).toBe(false);
  });
});
