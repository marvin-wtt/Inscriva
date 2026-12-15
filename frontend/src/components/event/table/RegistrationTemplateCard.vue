<template>
  <!-- Short values as tiles, as many to a row as fit; long ones and lists
       across the full width. Always in the template's order. -->
  <div
    v-if="fields.length > 0"
    class="card-grid"
    data-test="registration-template-card"
  >
    <template
      v-for="field in fields"
      :key="field.key"
    >
      <div
        v-if="field.kind === 'single'"
        class="fact rounded-lg"
        :class="`fact--${field.span}`"
      >
        <div class="fact-label">
          {{ to(field.column.label) }}
        </div>
        <div class="fact-value">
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
        class="fact fact--wide rounded-lg"
        data-test="registration-template-list"
      >
        <!-- Too many columns to fit even at their narrowest: the grid
             scrolls sideways, labels with their values. -->
        <horizontal-scroller class="full-width">
          <div
            class="list-grid"
            :style="{ gridTemplateColumns: gridColumns(field.columns.length) }"
          >
            <div
              v-for="column in field.columns"
              :key="column.column.name"
              class="fact-label"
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
                class="fact-value"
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
  isHeaderColumn,
  fieldSpan,
  listEntries,
  templateColumns,
  templateRenderers,
  type FieldSpan,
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
  | ({
      kind: 'single';
      key: string;
      value: unknown;
      span: FieldSpan;
    } & RenderedColumn)
  | {
      kind: 'list';
      key: string;
      columns: RenderedColumn[];
      entries: unknown[][];
    };

// The data columns: the row index and the action menu mean nothing here, and
// the header already shows the name.
const columns = computed<CTableColumnTemplate[]>(() =>
  templateColumns(template, event.countries.length > 1).filter(
    (column) =>
      column.name !== '_index' &&
      column.name !== '_action' &&
      !isHeaderColumn(column),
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
        span: fieldSpan(field),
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
/* The overview's tiles: as many to a row as fit, the narrowest phone still
   fitting two (a double tile is a full row there). */
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
  gap: 8px;
  padding: 8px 20px 20px;
}

.fact {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-width: 0;
  padding: 12px 14px;
  background: var(--md3-surface-container-high);
  color: var(--md3-on-surface);
}

.fact--double {
  grid-column: span 2;
}

.fact--wide {
  grid-column: 1 / -1;
}

// Wraps rather than cutting off: a long question title is still read whole.
.fact-label {
  max-width: 100%;
  overflow-wrap: break-word;
  hyphens: auto;
  font-size: 0.75rem;
  line-height: 1rem;
  letter-spacing: 0.02em;
  color: var(--md3-on-surface-variant);
}

.fact-value {
  display: flex;
  align-items: center;
  max-width: 100%;
  min-height: 1.5rem;
  font-size: 1rem;
  font-weight: 500;
  line-height: 1.5rem;
  overflow-wrap: anywhere;
}

// A small table in the tile's own type: the labels head their columns, each
// entry is one line of values.
.list-grid {
  display: grid;
  column-gap: 24px;
  row-gap: 2px;

  > .fact-label {
    margin-bottom: 2px;
  }

  > * {
    min-width: 0;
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
