import { computed, type Ref, ref, watch } from 'vue';
import { valueAtPath } from '@inscriva/common/form';
import { useInternalValueText } from '@/composables/internalValueText';
import { useRegistrationHelper } from '@/composables/registrationHelper';
import {
  templateColumns,
  templateFilter,
  templateRenderers,
} from '@/components/event/table/tableTemplateView';
import {
  PLAIN_TEMPLATE_ID,
  useTableTemplateList,
  type TableTemplateListInput,
} from '@/components/event/table/useTableTemplateList';

import type { QTable } from 'quasar';
import type { EventDetails, Registration } from '@inscriva/common/entities';
import type {
  CTableColumnTemplate,
  CTableTemplate,
} from '@/types/CTableTemplate';

export type Pagination = Exclude<QTable['pagination'], undefined>;

export { PLAIN_TEMPLATE_ID };

export interface ResultTableModelInput extends TableTemplateListInput {
  event: Ref<EventDetails>;
  registrations: Ref<Registration[]>;
}

export interface ResultTableModelOptions {
  initialTemplateId?: string | null;
}

function matchesSearch(value: unknown, search: string): boolean {
  if (value == null) {
    return false;
  }
  if (typeof value === 'string') {
    return value.toLowerCase().includes(search);
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value).toLowerCase().includes(search);
  }
  if (Array.isArray(value)) {
    return value.some((entry) => matchesSearch(entry, search));
  }
  if (typeof value === 'object') {
    return Object.values(value).some((entry) => matchesSearch(entry, search));
  }

  return false;
}

// Mirrors Quasar QTable's own default sort comparator (see
// node_modules/quasar/src/components/table/table-sort.js) so rows consumed
// outside the table itself (CSV export) land in the same order as what
// QTable renders on screen, instead of QTable's sort staying purely a
// display-time reshuffle that this composable's `rows` never reflected.
function compareSortValues(a: unknown, b: unknown): number {
  if (a == null) {
    return -1;
  }
  if (b == null) {
    return 1;
  }
  if (
    typeof a === 'number' &&
    typeof b === 'number' &&
    Number.isFinite(a) &&
    Number.isFinite(b)
  ) {
    return a - b;
  }
  if (a instanceof Date && b instanceof Date) {
    return a.getTime() - b.getTime();
  }
  if (typeof a === 'boolean' && typeof b === 'boolean') {
    return Number(a) - Number(b);
  }

  // Matches QTable's own fallback exactly, including its blind spot: an
  // object-valued column (e.g. address) stringifies to a useless
  // "[object Object]" here, same as it would on screen.
  // eslint-disable-next-line @typescript-eslint/no-base-to-string
  const strA = String(a).toLocaleString().toLowerCase();
  // eslint-disable-next-line @typescript-eslint/no-base-to-string
  const strB = String(b).toLocaleString().toLowerCase();

  return strA < strB ? -1 : strA === strB ? 0 : 1;
}

function fieldValue(column: CTableColumnTemplate, row: unknown): unknown {
  return typeof column.field === 'function'
    ? column.field(row)
    : valueAtPath(column.field, row);
}

// Exported (only) for direct unit testing — sortRows has no Vue/Pinia
// dependency of its own, unlike the rest of this composable.
export function sortRows(
  rows: Registration[],
  columns: CTableColumnTemplate[],
  pagination: Pagination,
): Registration[] {
  const column = pagination.sortBy
    ? columns.find((c) => c.name === pagination.sortBy)
    : undefined;

  if (!column || column.purged) {
    return rows;
  }

  const dir = pagination.descending ? -1 : 1;
  const compare = column.sort ?? compareSortValues;

  return [...rows].sort(
    (a, b) => dir * compare(fieldValue(column, a), fieldValue(column, b)),
  );
}

export function useResultTableModel(
  input: ResultTableModelInput,
  options: ResultTableModelOptions = {},
) {
  const registrationAccessor = useRegistrationHelper();
  const { visibleTemplates, findTemplate, defaultTemplate } =
    useTableTemplateList(input);

  const internalText = useInternalValueText();

  // A choice stores a key, which says nothing about its label's order.
  function sortedByLabel(column: CTableColumnTemplate): CTableColumnTemplate {
    const { internalField: field } = column;

    return field?.type === 'CHOICE'
      ? {
          ...column,
          sort: (a, b) =>
            compareSortValues(internalText(field, a), internalText(field, b)),
        }
      : column;
  }

  const pagination = ref<Pagination>({
    rowsPerPage: 0,
    sortBy: null,
  });

  const groupFilter = ref<string[] | undefined>([]);

  const searchFilter = ref<string | null>('');

  // An event's groups are its countries.
  const groups = computed(() => input.event.value.countries);

  function applyTemplateSort(template: CTableTemplate) {
    pagination.value.sortBy = template.sortBy ?? null;
    pagination.value.descending = template.sortDirection === 'desc';
  }

  // The selection is an id, fixed here from the inputs as they are at creation
  // — callers must create the model with its data loaded (see
  // `ResultTableInteractive`). Template list changes (realtime updates, edits)
  // never move it; they only replace the instance it resolves to. Should the
  // selected template be deleted, the default stands in.
  const selectedTemplateId = ref<string>(
    (findTemplate(options.initialTemplateId) ?? defaultTemplate()).id,
  );

  const template = computed<CTableTemplate>({
    get: () => findTemplate(selectedTemplateId.value) ?? defaultTemplate(),
    set: (value) => {
      selectedTemplateId.value = value.id;
    },
  });

  // The active template may be hidden (e.g. resolved from a dashboard deep
  // link); keep it in the select options so its label can still be rendered
  // instead of leaving the picker showing a blank selection.
  const templateOptions = computed<CTableTemplate[]>(() => {
    const visible = visibleTemplates.value;
    if (
      template.value.hidden &&
      !visible.some((t) => t.id === template.value.id)
    ) {
      return [...visible, template.value];
    }
    return visible;
  });

  // Keyed on the template's sort config rather than its instance, so an
  // unrelated update (a refetched copy, a renamed column) doesn't reset a sort
  // the user picked by clicking a column header, while switching templates or
  // editing the active one's sort does apply.
  watch(
    [
      () => template.value.id,
      () => template.value.sortBy,
      () => template.value.sortDirection,
    ],
    () => applyTemplateSort(template.value),
    { immediate: true },
  );

  const rows = computed<Registration[]>(() => {
    let r = input.registrations.value.filter(templateFilter(template.value));

    // Group filter (interactive-only typically)
    if (Array.isArray(groupFilter.value) && groupFilter.value.length > 0) {
      r = r.filter((value) => {
        const group = registrationAccessor.group(value);
        return group && groupFilter.value?.includes(group);
      });
    }

    // Free-text search across the values of the visible template columns
    const search = searchFilter.value?.trim().toLowerCase() ?? '';
    if (search.length > 0) {
      const searched = template.value.columns.filter(
        (column) => !column.purged,
      );
      r = r.filter((row) =>
        searched.some((column) => {
          const value = fieldValue(column, row);
          return matchesSearch(
            // As the cell shows it: a choice by its label, say.
            column.internalField
              ? internalText(column.internalField, value)
              : value,
            search,
          );
        }),
      );
    }

    return sortRows(
      r,
      template.value.columns.map(sortedByLabel),
      pagination.value,
    );
  });

  const columns = computed<CTableColumnTemplate[]>(() =>
    templateColumns(
      {
        ...template.value,
        columns: template.value.columns.map(sortedByLabel),
      },
      groups.value.length > 1,
    ),
  );

  const renderers = computed(() => templateRenderers(columns.value));

  return {
    pagination,
    templateOptions,
    template,
    rows,
    columns,
    renderers,
    groupFilter,
    searchFilter,
    groups,
  };
}
