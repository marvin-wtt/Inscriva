import { describe, expect, it } from 'vitest';
import type { InternalField } from '@inscriva/common/entities';
import { TableTemplateReferenceChecker } from '@inscriva/common/form';
import { internalFieldColumn } from './internalFieldColumn';

function column(field: Partial<InternalField>) {
  return internalFieldColumn({
    key: 'arrived',
    label: { default: 'Arrived' },
    ...field,
  } as InternalField);
}

describe('internalFieldColumn', () => {
  it('reads values and files from where they are stored', () => {
    expect(column({ type: 'CHECKBOX' })).toMatchObject({
      field: 'customData.arrived',
      source: 'custom',
      renderAs: 'editor',
      label: { default: 'Arrived' },
    });
    expect(column({ type: 'FILE' })).toMatchObject({
      field: 'customFiles.arrived',
      renderAs: 'file_editor',
    });
  });

  it('passes the reference check', () => {
    const field = { key: 'arrived', type: 'TEXT' } as InternalField;
    const checker = new TableTemplateReferenceChecker({}, [field]);

    expect(checker.check({ columns: [column(field)] })).toEqual([]);
  });
});
