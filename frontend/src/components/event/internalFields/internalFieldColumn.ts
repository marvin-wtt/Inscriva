import type {
  InternalField,
  TableColumnTemplate,
} from '@inscriva/common/entities';
import { internalFieldPath } from '@inscriva/common/form';
import { uniqueName } from '@/utils/uniqueName';

/** How a field's column shows and edits it; its type decides the rest. */
export function internalFieldRenderer(
  field: Pick<InternalField, 'type'>,
): string {
  return field.type === 'FILE' ? 'file_editor' : 'editor';
}

/** The column a list gets for a field, under a name none of its others has. */
export function internalFieldColumn(
  field: InternalField,
  columns: readonly Pick<TableColumnTemplate, 'name'>[] = [],
): TableColumnTemplate {
  return {
    name: uniqueName(
      field.key.replace(/\s+/g, '_'),
      columns.map(({ name }) => name),
    ),
    label: field.label,
    field: internalFieldPath(field),
    source: 'custom',
    align: field.type === 'CHECKBOX' ? 'center' : 'left',
    renderAs: internalFieldRenderer(field),
    sortable: field.type !== 'FILE',
    shrink: field.type === 'CHECKBOX',
  };
}
