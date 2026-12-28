import type {
  InternalField,
  TableColumnTemplate,
} from '@inscriva/common/entities';
import { internalFieldPath } from '@inscriva/common/form';

/** How a field's column shows and edits it; its type decides the rest. */
export function internalFieldRenderer(
  field: Pick<InternalField, 'type'>,
): string {
  return field.type === 'FILE' ? 'file_editor' : 'editor';
}

/** The column that shows a field. */
export function internalFieldColumn(field: InternalField): TableColumnTemplate {
  return {
    name: field.key.replace(/\s+/g, '_'),
    label: field.label,
    field: internalFieldPath(field),
    source: 'custom',
    align: field.type === 'CHECKBOX' ? 'center' : 'left',
    renderAs: internalFieldRenderer(field),
    sortable: field.type !== 'FILE',
    shrink: field.type === 'CHECKBOX',
  };
}
