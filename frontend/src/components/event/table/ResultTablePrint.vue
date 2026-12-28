<template>
  <q-table
    v-model:pagination="pagination"
    :columns="columns as QTableColumn[]"
    :rows
    :rows-per-page-options="[0]"
    :title
    class="print-table"
    dense
    flat
    hide-bottom
    row-key="name"
    binary-state-sort
    :dark="false"
  >
    <template
      v-for="column in columns"
      :key="column.name"
      #[`header-cell-${column.name}`]="columnProps"
    >
      <q-th
        :auto-width="column.shrink"
        :props="columnProps"
        :class="wrapClass(column.name)"
        style="vertical-align: bottom"
      >
        <a
          :class="
            'headerVertical' in column && column.headerVertical
              ? 'text-vertical'
              : ''
          "
        >
          {{ to(columnProps.col.label) }}
        </a>
        <purged-column-icon
          v-if="column.purged"
          printing
        />
      </q-th>
    </template>

    <template
      v-for="[key, renderer] in renderers"
      :key
      #[`body-cell-${key}`]="rendererProps"
    >
      <q-td
        :props="rendererProps"
        :key
        :class="wrapClass(key)"
      >
        <table-cell-wrapper
          :renderer
          :event
          :props="rendererProps as QTableBodyCellProps<unknown, Registration>"
          printing
        />
      </q-td>
    </template>
  </q-table>

  <!-- A page that ends without this line continues on the next one. -->
  <div class="print-table-end">
    {{ t('end', { title: title ?? '', count: rows.length }) }}
  </div>
</template>

<script lang="ts" setup>
import { type QTableColumn } from 'quasar';
import { useObjectTranslation } from '@/composables/objectTranslation';

import type {
  EventDetails,
  InternalField,
  TableTemplate,
  TableColumnTemplate,
  Registration,
} from '@inscriva/common/entities';

import TableCellWrapper from '@/components/event/table/TableCellWrapper.vue';
import PurgedColumnIcon from '@/components/event/table/PurgedColumnIcon.vue';
import type { QTableBodyCellProps } from '@/types/quasar/QTableBodyCellProps';
import { useResultTableModel } from './useResultTableModel';
import { toRef } from 'vue';
import { WRAP_CELL_CLASS_NAME } from '@/pages/print/pageOrientation';
import { useI18n } from 'vue-i18n';

const {
  questions,
  registrations,
  template,
  internalFields,
  event,
  title,
  groups,
} = defineProps<{
  questions: TableColumnTemplate[];
  registrations: Registration[];
  template: TableTemplate;
  internalFields: InternalField[];
  event: EventDetails;
  title?: string | undefined;
  groups?: string[] | undefined;
}>();

const { t } = useI18n();
const { to } = useObjectTranslation();

const { pagination, rows, columns, renderers, groupFilter } =
  useResultTableModel(
    {
      questions: toRef(() => questions),
      registrations: toRef(() => registrations),
      templates: toRef(() => [template]),
      internalFields: toRef(() => internalFields),
      event: toRef(() => event),
    },
    { initialTemplateId: template.id },
  );

groupFilter.value = groups ?? [];

function wrapClass(columnName: string): string | undefined {
  return renderers.value.get(columnName)?.wrapsInPrint()
    ? WRAP_CELL_CLASS_NAME
    : undefined;
}
</script>

<style lang="scss">
.text-vertical {
  white-space: nowrap;
  vertical-align: bottom;
  writing-mode: vertical-rl;
  transform: rotate(-180deg);
}

.print-table {
  height: auto;
  background: white;

  .q-table__top,
  .q-table__bottom {
    display: none;
  }

  // Quasar makes this a scroll container. Paper can't scroll: it would print
  // the scrollbar and cut the columns behind it.
  .q-table__middle {
    overflow: visible;
  }

  table {
    width: 100%;
  }

  // Headings are often whole questions, far wider than their answers.
  thead tr th {
    white-space: normal;
  }

  // Invisible, but it would wrap onto a line of its own.
  th:not(.sorted) .q-table__sort-icon {
    display: none;
  }

  // Set by `pageOrientation` once it knows how wide the cells are unwrapped.
  .print-table--wrapped .print-cell--wrap {
    white-space: normal;

    .cell-value {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
  }

  thead tr th {
    position: static;
    background: white;
  }

  // Never split a single row across a page boundary.
  tbody tr,
  thead tr {
    break-inside: avoid;
    page-break-inside: avoid; // legacy fallback
  }
}
</style>

<style lang="scss" scoped>
.print-table-end {
  margin-top: 2mm;
  padding-top: 1.5mm;
  border-top: 1px solid rgba(0, 0, 0, 0.3);
  font-size: 9pt;
  font-style: italic;
  opacity: 0.75;
  text-align: center;
  // Keep it on the page of the last row, never alone on a new page.
  break-before: avoid;
  page-break-before: avoid;
}
</style>

<i18n lang="yaml" locale="en">
end: 'End of {title} · Entries: {count}'
</i18n>

<i18n lang="yaml" locale="de">
end: 'Ende von {title} · Einträge: {count}'
</i18n>

<i18n lang="yaml" locale="fr">
end: 'Fin de {title} · Entrées : {count}'
</i18n>

<i18n lang="yaml" locale="pl">
end: 'Koniec: {title} · Wpisy: {count}'
</i18n>

<i18n lang="yaml" locale="cs">
end: 'Konec: {title} · Záznamy: {count}'
</i18n>
