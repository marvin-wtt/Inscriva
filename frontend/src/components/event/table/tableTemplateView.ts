import type { Registration } from '@inscriva/common/entities';
import type {
  CTableColumnTemplate,
  CTableTemplate,
} from '@/types/CTableTemplate';
import TableComponentRegistry from '@/components/event/table/ComponentRegistry';
import { TableCellRenderer } from '@/components/event/table/TableCellRenderer';
import { PURGED_CELL } from '@/components/event/table/tableCells/purgedCell';
import { ExpressionEvaluator } from '@/lib/surveyJs/ExpressionEvaluator';
import { valueAtPath } from '@inscriva/common/form';

/*
 * What a table template shows, apart from the table showing it: shared by the
 * table and a registration's details, so both agree on who a template covers
 * and how its columns render.
 */

/**
 * Whether a registration belongs to a template, by the template's own filters.
 * The group filter and the search are how a table is viewed, not part of the
 * template, so they stay with the table. Built once per template: the filter
 * expression is parsed here, not per registration.
 */
export function templateFilter(
  template: CTableTemplate,
): (registration: Registration) => boolean {
  const expression =
    template.filter != null ? new ExpressionEvaluator(template.filter) : null;
  const statuses =
    template.filterStatus && template.filterStatus.length > 0
      ? template.filterStatus
      : null;
  const { localFilter, filterRoles } = template;

  return (registration) => {
    if (expression && !expression.evaluate(registration)) {
      return false;
    }
    if (statuses && !statuses.includes(registration.status)) {
      return false;
    }
    // Local (frontend-only) predicate, e.g. "missing contact details".
    if (localFilter && !localFilter(registration)) {
      return false;
    }
    // The roles a template leaves out. A registration without a role is a
    // participant's.
    if (filterRoles) {
      const role = registration.computedData.role ?? 'participant';
      if (filterRoles.includes(role)) {
        return false;
      }
    }

    return true;
  };
}

/**
 * The columns a template shows: the group column only where an event has
 * several groups, plus its index and action columns.
 */
export function templateColumns(
  template: CTableTemplate,
  multipleGroups: boolean,
): CTableColumnTemplate[] {
  // A single-group event's column would always say the same.
  const columns = template.columns.filter(
    (column) =>
      multipleGroups ||
      column.source !== 'meta' ||
      column.fieldName !== 'group',
  );

  if (template.indexed) {
    columns.unshift({
      name: '_index',
      field: '',
      fieldName: '',
      label: {},
      align: 'center',
      renderAs: 'index',
      shrink: true,
    });
  }

  if (template.actions !== false) {
    columns.push({
      name: '_action',
      align: 'center',
      label: {},
      field: '',
      fieldName: '',
      renderAs: 'action',
      shrink: true,
    });
  }

  return columns;
}

/** The renderer of each column, by column name. */
export function templateRenderers(
  columns: CTableColumnTemplate[],
): Map<string, TableCellRenderer> {
  const renderers = new Map<string, TableCellRenderer>();

  columns.forEach((column) => {
    // Custom (staff-entered) fields are meant to be editable text by
    // default, even if a column was ever persisted without an explicit
    // renderAs (e.g. via direct API use) — fall back to the editor rather
    // than the generic read-only default cell.
    column.renderAs ??= column.source === 'custom' ? 'editor' : 'default';

    // Shown in every row: no condition may hide that the data is gone.
    if (column.purged) {
      renderers.set(
        column.name,
        new TableCellRenderer(TableComponentRegistry.load(PURGED_CELL), {
          ...column,
          showIf: null,
          hideIf: null,
          isArray: false,
        }),
      );
      return;
    }

    const componentEntry = TableComponentRegistry.load(column.renderAs);

    if (componentEntry.component) {
      renderers.set(column.name, new TableCellRenderer(componentEntry, column));
    }
  });

  return renderers;
}

/** A field of a registration's card: one column, or neighbours reading one list. */
export type CardField =
  | { kind: 'single'; column: CTableColumnTemplate }
  | { kind: 'list'; list: string; columns: CTableColumnTemplate[] };

/**
 * The list an array column reads from: its path up to the first `.*`, e.g.
 * `data.emergency_contacts.*`. A purged column has none: it shows one cell.
 */
export function listOf(column: CTableColumnTemplate): string | null {
  if (!column.isArray || column.purged) {
    return null;
  }
  const index = column.fieldName.indexOf('.*');

  return index < 0 ? null : column.fieldName.slice(0, index + 2);
}

/**
 * The card's fields in the template's order. Neighbouring columns reading the
 * same list become one field shown entry by entry, so values of one entry (a
 * contact's name and number) stay together. Only neighbours: the manager's
 * column order is the only intent known, so nothing is moved.
 */
export function cardFields(columns: CTableColumnTemplate[]): CardField[] {
  const fields: CardField[] = [];

  for (const column of columns) {
    const list = listOf(column);
    const previous = fields.at(-1);

    if (list === null) {
      fields.push({ kind: 'single', column });
    } else if (previous?.kind === 'list' && previous.list === list) {
      previous.columns.push(column);
    } else if (
      previous?.kind === 'single' &&
      listOf(previous.column) === list
    ) {
      fields[fields.length - 1] = {
        kind: 'list',
        list,
        columns: [previous.column, column],
      };
    } else {
      fields.push({ kind: 'single', column });
    }
  }

  return fields;
}

/**
 * The values of a list field, one row per entry and one value per column.
 * Read entry by entry rather than through each column's flattened path, so an
 * answer that is a list itself (checkboxes, a nested list) stays with its
 * entry instead of shifting the ones after it.
 */
export function listEntries(
  field: Extract<CardField, { kind: 'list' }>,
  row: unknown,
): unknown[][] {
  const entries = valueAtPath(field.list.slice(0, -2), row);
  if (!Array.isArray(entries)) {
    return [];
  }
  const rests = field.columns.map((column) =>
    column.fieldName.slice(field.list.length + 1),
  );

  return entries.map((entry: unknown) =>
    rests.map((rest) => (rest ? valueAtPath(rest, entry) : entry)),
  );
}

// Display types whose value runs long or over several lines.
const WIDE_RENDERERS = new Set<string>([
  'text',
  'address',
  'language_skills',
  'editor',
  'file',
  'file_editor',
]);

// Display types of one unbreakable word too long for a tile: an address
// split mid-word is unreadable.
const DOUBLE_RENDERERS = new Set<string>(['email']);

/** How much of a card's row a field takes. */
export type FieldSpan = 'tile' | 'double' | 'wide';

/**
 * The room a card field takes, by its column's display type, never by a
 * registration's data, so a template's card looks the same for everyone.
 * Lists (a list column, neighbours reading one list) and long display types
 * take the full width; one short value is a tile.
 */
export function fieldSpan(field: CardField): FieldSpan {
  if (field.kind === 'list') {
    return 'wide';
  }
  const { column } = field;
  // Of the internal fields only a text runs long.
  if (column.internalField) {
    return column.internalField.type === 'TEXT' ? 'wide' : 'tile';
  }
  const renderAs = column.renderAs ?? 'default';

  if (
    (column.isArray === true && !column.purged) ||
    WIDE_RENDERERS.has(renderAs)
  ) {
    return 'wide';
  }

  return DOUBLE_RENDERERS.has(renderAs) && !column.purged ? 'double' : 'tile';
}

/** Columns a card leaves out: what its header already shows, the name. */
export function isHeaderColumn(column: CTableColumnTemplate): boolean {
  return column.renderAs === 'name';
}
