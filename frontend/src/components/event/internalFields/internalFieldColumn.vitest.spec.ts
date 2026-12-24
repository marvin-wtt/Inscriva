import { describe, expect, it } from 'vitest';
import type { InternalField } from '@inscriva/common/entities';
import { TableTemplateReferenceChecker } from '@inscriva/common/form';
import { internalFieldColumn } from './internalFieldColumn';

function column(field: Partial<InternalField>, taken: string[] = []) {
  return internalFieldColumn(
    {
      key: 'arrived',
      label: { default: 'Arrived' },
      ...field,
    } as InternalField,
    taken.map((name) => ({ name, label: 'x', field: 'x' })),
  );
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

  it('keeps its name apart from the other columns', () => {
    const first = column({ type: 'TEXT' }).name;

    expect(column({ type: 'TEXT' }, [first]).name).not.toBe(first);
  });

  it('passes the reference check', () => {
    const field = { key: 'arrived', type: 'TEXT' } as InternalField;
    const checker = new TableTemplateReferenceChecker({}, [field]);

    expect(checker.check({ columns: [column(field)] })).toEqual([]);
  });
});
