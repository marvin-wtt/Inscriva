<template>
  <!-- One click ticks it off, without an edit mode. -->
  <q-checkbox
    v-if="editable && field?.type === 'CHECKBOX'"
    :model-value="pending ?? cellProps.value === true"
    :aria-label="inputLabel"
    :disable="saving"
    dense
    data-test="internal-checkbox"
    @click.stop
    @update:model-value="toggle"
  />

  <div
    v-else-if="editable && field && editor"
    class="editor-cell row items-center no-wrap full-width full-height cursor-pointer"
    :class="{ 'editor-cell--grid': gridMode }"
    data-test="internal-value"
    @click.stop="open"
  >
    <!-- The input takes the cell's place, so the row grows to fit it. -->
    <component
      :is="editor.component"
      v-if="inline"
      v-model="draft"
      :field
      :label="inputLabel"
      :disable="saving"
      class="editor-inline-input full-width"
      @done="commit"
      @cancel="close"
      @focusout="commit"
      @click.stop
    >
      <template #append>
        <q-btn
          icon="close"
          size="sm"
          flat
          dense
          round
          :aria-label="t('internalFields.action.cancel')"
          @mousedown.prevent
          @click.stop="close"
        />
        <q-btn
          icon="check"
          size="sm"
          color="primary"
          :loading="saving"
          flat
          dense
          round
          :aria-label="t('internalFields.action.save')"
          @mousedown.prevent
          @click.stop="commit"
        />
      </template>
    </component>

    <div
      v-else
      class="row items-center no-wrap full-width"
    >
      <div class="editor-value col ellipsis">
        <default-table-cell
          :props="textProps"
          :event
          :printing
          :grid-mode="gridMode"
        />
      </div>
      <q-icon
        class="editor-edit-icon"
        name="edit"
        size="18px"
      />
    </div>

    <q-menu
      v-if="largeScreen && editor.saves === 'picking'"
      v-model="editing"
      no-parent-event
    >
      <component
        :is="editor.component"
        v-model="draft"
        :field
        :label="inputLabel"
        @done="commit"
      />
    </q-menu>

    <q-dialog
      v-if="!largeScreen"
      v-model="editing"
    >
      <q-card style="min-width: 280px">
        <q-card-section class="q-pb-none">
          <div class="text-subtitle1">{{ label }}</div>
          <div
            v-if="registrationName"
            class="text-caption text-on-surface-variant"
          >
            {{ registrationName }}
          </div>
        </q-card-section>
        <q-card-section>
          <component
            :is="editor.component"
            v-model="draft"
            :field
            :label="inputLabel"
            :disable="saving"
            @done="commit"
          />
        </q-card-section>
        <q-card-actions align="right">
          <m-btn
            :label="t('internalFields.action.cancel')"
            :disable="saving"
            text
            @click="close"
          />
          <m-btn
            v-if="editor.saves === 'leaving'"
            :label="t('internalFields.action.save')"
            :loading="saving"
            color="primary"
            @click="commit"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-inner-loading
      :showing="saving"
      color="primary"
      size="24px"
    />
  </div>

  <default-table-cell
    v-else
    :props="textProps"
    :event
    :printing
    :grid-mode="gridMode"
  />
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import type { InternalField } from '@inscriva/common/entities';
import type { TableCellProps } from '@/components/event/table/tableCells/TableCellProps';
import DefaultTableCell from '@/components/event/table/tableCells/DefaultTableCell.vue';
import { INTERNAL_FIELD_TYPE_INFO } from '@/components/event/internalFields/internalFieldTypes';
import { useInternalFieldValue } from '@/composables/internalFieldValue';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { parseLocalDate } from '@/utils/date';
import { formatPersonName } from '@/utils/formatters';
import { internalValueText } from '@/utils/internalFieldValue';

const {
  props: cellProps,
  event,
  printing,
  gridMode = false,
} = defineProps<TableCellProps>();

const quasar = useQuasar();
const { t, d } = useI18n({ useScope: 'global' });
const { to } = useObjectTranslation();

// Attached by the template list; none when the column's field is gone.
const field = computed<InternalField | undefined>(
  () => (cellProps.col as { internalField?: InternalField }).internalField,
);
const editor = computed(
  () => field.value && INTERNAL_FIELD_TYPE_INFO[field.value.type].editor,
);

const {
  editable: writable,
  saving,
  save,
} = useInternalFieldValue(() => ({
  registrationId: cellProps.row.id,
  field: field.value,
  event,
}));
const editable = computed<boolean>(() => !printing && writable.value);

const textProps = computed(() => ({
  ...cellProps,
  value: field.value
    ? internalValueText(field.value, cellProps.value, {
        translate: to,
        yesLabel: t('internalFields.yes'),
        date: (date) => d(parseLocalDate(date), { dateStyle: 'medium' }),
      })
    : cellProps.value,
}));

// The template's label: q-table passes the column through untranslated.
const label = computed<string>(() => to(cellProps.col.label));

const registrationName = computed<string>(() => {
  const { firstName, lastName } = cellProps.row.computedData;

  return formatPersonName([firstName, lastName].filter(Boolean).join(' '));
});

const inputLabel = computed<string>(() =>
  [label.value, registrationName.value].filter(Boolean).join(', '),
);

const largeScreen = computed<boolean>(() => quasar.screen.gt.sm);
const editing = ref<boolean>(false);
const draft = ref<unknown>(null);
const inline = computed<boolean>(
  () => editing.value && largeScreen.value && editor.value?.saves === 'leaving',
);

// The tick as clicked while it is being saved.
const pending = ref<boolean | null>(null);

async function toggle(checked: boolean) {
  pending.value = checked;
  // Not ticked is no value.
  await save(checked || null);
  pending.value = null;
}

function open() {
  if (editing.value || saving.value) {
    return;
  }
  draft.value = cellProps.value ?? null;
  editing.value = true;
}

function close() {
  editing.value = false;
}

// Also when focus leaves the input. Closing it moves the focus once more,
// which must not save what was cancelled.
async function commit() {
  if (!editing.value || saving.value) {
    return;
  }
  if (draft.value === (cellProps.value ?? null) || (await save(draft.value))) {
    close();
  }
}
</script>

<style lang="scss" scoped>
// Anchor the q-inner-loading overlay shown while saving.
.editor-cell {
  position: relative;
  min-width: 8rem;
}

// Editability affordance: highlight the cell on hover when it can be edited.
.editor-cell.cursor-pointer {
  border-radius: 4px;
  transition:
    background-color 120ms ease,
    box-shadow 120ms ease;

  &:hover {
    background: rgba(var(--md3-primary-rgb), 0.1);
    box-shadow: inset 0 0 0 1px var(--md3-primary);

    .editor-edit-icon {
      color: var(--md3-primary);
    }
  }
}

// Outside the table (e.g. row card dialog) there is no cell height to fill, so
// give the row a tappable height of its own instead of relying on full-height.
.editor-cell--grid {
  min-height: 36px;
}

// Let the value shrink so it ellipsizes instead of pushing the icon past the
// trailing edge of the cell.
.editor-value {
  min-width: 0;
}

// Keep the edit affordance pinned to the trailing edge of the row.
.editor-edit-icon {
  flex: none;
  margin-left: auto;
  color: var(--md3-on-surface-variant);
}

// The inline editor sits in the normal flow: the row grows in height to fit it.
// min-width: 0 lets the field shrink to the column width so it does not widen
// the column more than the input genuinely needs (the action buttons).
.editor-inline-input {
  min-width: 8rem;

  :deep(.q-field__control) {
    padding: 0 4px 0 8px;
  }

  // In an auto-layout table the column is sized to the input's preferred width,
  // which comes from the native input's default `size="20"` (~20 chars) and
  // would inflate the column while editing. A *definite* width overrides that
  // intrinsic width (a percentage width would be treated as the intrinsic ~20ch
  // and not help). Setting it to a small value lets the column grow to at least
  // that minimum so the editor stays usable on narrow columns; min-width: 100%
  // (a percentage, so it contributes nothing to intrinsic sizing) then stretches
  // the input to fill wider columns.
  :deep(.q-field__native) {
    width: 0;
    min-width: 100%;
  }

  :deep(.q-field__append) {
    padding-left: 2px;
  }
}
</style>
