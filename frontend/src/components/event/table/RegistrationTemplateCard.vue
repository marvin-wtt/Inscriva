<template>
  <div
    v-if="fields.length > 0"
    class="field-list"
    data-test="registration-template-card"
  >
    <template
      v-for="field in fields"
      :key="field.key"
    >
      <div
        v-if="field.kind === 'single'"
        class="field-row"
      >
        <div class="field-label">
          {{ to(field.column.label) }}
        </div>
        <div class="field-value">
          <table-cell-wrapper
            :renderer="field.renderer"
            :event
            :props="cellProps(field.column, field.value)"
            grid-mode
          />
        </div>
      </div>

      <!-- Neighbouring columns of one list: labels once, then one line per
           entry, so the values of an entry stay together. -->
      <div
        v-else
        class="field-row"
        data-test="registration-template-list"
      >
        <!-- Too many columns to fit even at their narrowest: the grid
             scrolls sideways, labels with their values. -->
        <horizontal-scroller>
          <div
            class="list-grid"
            :style="{ gridTemplateColumns: gridColumns(field.columns.length) }"
          >
            <div
              v-for="column in field.columns"
              :key="column.column.name"
              class="field-label"
            >
              {{ to(column.column.label) }}
            </div>
            <template
              v-for="(entry, index) in field.entries"
              :key="index"
            >
              <div
                v-for="(value, position) in entry"
                :key="position"
                class="field-value list-value"
                data-test="registration-template-list-value"
              >
                <table-cell-wrapper
                  :renderer="field.columns[position]!.renderer"
                  :event
                  :props="cellProps(field.columns[position]!.column, value)"
                  grid-mode
                />
              </div>
            </template>
          </div>
        </horizontal-scroller>
      </div>
    </template>
  </div>

  <div
    v-else
    class="empty-state column flex-center text-center q-pa-xl"
  >
    <q-icon
      name="inbox"
      size="40px"
      class="empty-icon"
    />
    <div class="text-body2 q-mt-sm">
      {{ t('empty') }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { EventDetails, Registration } from '@inscriva/common/entities';
import type {
  CTableColumnTemplate,
  CTableTemplate,
} from '@/types/CTableTemplate';
import type { TableCellRenderer } from '@/components/event/table/TableCellRenderer';
import type { QTableBodyCellProps } from '@/types/quasar/QTableBodyCellProps';
import { valueAtPath } from '@inscriva/common/form';
import { useObjectTranslation } from '@/composables/objectTranslation';
import {
  cardFields,
  listEntries,
  templateColumns,
  templateRenderers,
} from '@/components/event/table/tableTemplateView';
import TableCellWrapper from '@/components/event/table/TableCellWrapper.vue';
import HorizontalScroller from '@/components/common/HorizontalScroller.vue';

/** One registration through one table template, read-only. */
const { registration, template, event } = defineProps<{
  registration: Registration;
  template: CTableTemplate;
  event: EventDetails;
}>();

const { t } = useI18n();
const { to } = useObjectTranslation();

interface RenderedColumn {
  column: CTableColumnTemplate;
  renderer: TableCellRenderer;
}

type Field =
  | ({ kind: 'single'; key: string; value: unknown } & RenderedColumn)
  | {
      kind: 'list';
      key: string;
      columns: RenderedColumn[];
      entries: unknown[][];
    };

// The data columns: the row index and the action menu mean nothing here.
const columns = computed<CTableColumnTemplate[]>(() =>
  templateColumns(template, event.countries.length > 1).filter(
    (column) => column.name !== '_index' && column.name !== '_action',
  ),
);

const renderers = computed(() => templateRenderers(columns.value));

function fieldValue(column: CTableColumnTemplate): unknown {
  return typeof column.field === 'function'
    ? column.field(registration)
    : valueAtPath(column.field, registration);
}

const fields = computed<Field[]>(() =>
  cardFields(
    columns.value.filter((column) => renderers.value.has(column.name)),
  ).map<Field>((field) => {
    if (field.kind === 'single') {
      return {
        kind: 'single',
        key: field.column.name,
        column: field.column,
        renderer: renderers.value.get(field.column.name)!,
        value: fieldValue(field.column),
      };
    }

    return {
      kind: 'list',
      key: field.columns.map((column) => column.name).join('+'),
      columns: field.columns.map((column) => ({
        column,
        renderer: renderers.value.get(column.name)!,
      })),
      entries: listEntries(field, registration),
    };
  }),
);

// Each column as wide as its widest value, the last taking the rest, none
// narrower than readable: below that the cells wrap, then the grid scrolls.
function gridColumns(count: number): string {
  const column = 'minmax(96px, max-content)';

  return count > 1
    ? `repeat(${count - 1}, ${column}) minmax(96px, 1fr)`
    : 'minmax(96px, 1fr)';
}

function cellProps(
  column: CTableColumnTemplate,
  value: unknown,
): QTableBodyCellProps<unknown, Registration> {
  return {
    row: registration,
    rowIndex: 0,
    col: column,
    value,
    key: column.name,
  } as unknown as QTableBodyCellProps<unknown, Registration>;
}
</script>

<style scoped lang="scss">
.field-list {
  padding: 4px 0;
}

.field-row {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 8px 20px;
  border-bottom: 1px solid var(--md3-outline-variant);
  transition: background-color 120ms ease;

  &:last-child {
    border-bottom: none;
  }

  &:hover {
    background: var(--md3-surface-container);
  }
}

.field-label {
  margin-bottom: 2px;
  color: var(--md3-on-surface-variant);
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.2px;
}

.field-value {
  display: flex;
  align-items: center;
  min-height: 24px;
  color: var(--md3-on-surface);
  text-align: left;
  white-space: normal;
  word-break: break-word;
}

// A small table in the card's own type: the labels head their columns like
// any field label, each entry is one line of values.
.list-grid {
  display: grid;
  column-gap: 24px;

  > * {
    min-width: 0;
    overflow-wrap: anywhere;
  }
}

.empty-state {
  color: var(--md3-on-surface-variant);
}

.empty-icon {
  opacity: 0.6;
}
</style>

<i18n lang="yaml" locale="en">
empty: 'No data to display'
</i18n>

<i18n lang="yaml" locale="de">
empty: 'Keine Daten vorhanden'
</i18n>

<i18n lang="yaml" locale="fr">
empty: 'Aucune donnée à afficher'
</i18n>

<i18n lang="yaml" locale="pl">
empty: 'Brak danych do wyświetlenia'
</i18n>

<i18n lang="yaml" locale="cs">
empty: 'Žádná data k zobrazení'
</i18n>
