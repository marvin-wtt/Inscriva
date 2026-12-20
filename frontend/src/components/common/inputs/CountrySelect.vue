<template>
  <!-- Phones: a field opening a full-screen picker, as the keyboard leaves a
       dropdown no room. -->
  <q-field
    v-if="useDialog"
    v-bind="$attrs"
    :model-value="chosen.length > 0 ? chosen : undefined"
    :label
    :disable
    :readonly
  >
    <!-- The field's root is a label for this id, so a tap anywhere on it
         presses the button. Chips are display-only: a button holds no
         controls, and the picker un-ticks them. -->
    <template #control="{ id }">
      <button
        :id
        type="button"
        class="country-select__control row items-center q-gutter-xs"
        :disabled="disable || readonly"
        @click="dialogOpen = true"
      >
        <country-chip
          v-for="code in chosen"
          :key="code"
          :code
        />
      </button>
    </template>
    <template #append>
      <q-icon
        v-if="!readonly"
        name="arrow_drop_down"
      />
    </template>
    <template
      v-if="$slots.before"
      #before
    >
      <slot name="before" />
    </template>
  </q-field>

  <q-select
    v-else
    ref="select"
    v-bind="$attrs"
    :model-value="model"
    :options
    :label
    :disable
    :readonly
    :multiple
    :use-chips="multiple"
    :fill-input="!multiple"
    :hide-selected="!multiple"
    color="primary"
    emit-value
    map-options
    use-input
    input-debounce="0"
    @update:model-value="onSelect"
    @filter="onFilter"
    @popup-show="takeSuggestions"
  >
    <template
      v-if="!multiple && typeof model === 'string' && model"
      #prepend
    >
      <country-icon
        :country="model"
        alt=""
      />
    </template>
    <!-- Quasar flattens every option into one list of siblings, so each needs
         a key of its own; the v-if branches would otherwise all share one. -->
    <template #option="scope">
      <q-item-label
        v-if="scope.opt.header"
        :key="scope.index"
        header
      >
        {{ scope.opt.label }}
      </q-item-label>
      <q-item
        v-else
        :key="scope.index"
        v-bind="scope.itemProps"
        :data-test="`country-option-${scope.opt.value}`"
      >
        <q-item-section avatar>
          <country-icon
            :country="scope.opt.value"
            alt=""
          />
        </q-item-section>
        <q-item-section>{{ scope.opt.label }}</q-item-section>
        <q-item-section
          v-if="scope.selected"
          side
        >
          <q-icon
            name="check"
            color="primary"
            size="20px"
          />
        </q-item-section>
      </q-item>
    </template>
    <template #selected-item="scope">
      <country-chip
        :code="scope.opt.value"
        :removable="!readonly && !disable"
        @remove="scope.removeAtIndex(scope.index)"
      />
    </template>
    <template #no-option>
      <q-item>
        <q-item-section class="text-on-surface-variant">
          {{ t('no_results') }}
        </q-item-section>
      </q-item>
    </template>
    <template
      v-if="$slots.before"
      #before
    >
      <slot name="before" />
    </template>
  </q-select>

  <country-picker-dialog
    v-if="useDialog"
    v-model="dialogOpen"
    v-model:selected="chosen"
    :title="label"
    :countries
    :suggested
    :multiple
  />
</template>

<script lang="ts" setup>
import { computed, ref, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { type QSelect, useQuasar } from 'quasar';
import { COUNTRY_CODES } from '@inscriva/common/utils';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import CountryChip from '@/components/common/inputs/country/CountryChip.vue';
import CountryPickerDialog from '@/components/common/inputs/country/CountryPickerDialog.vue';
import {
  browserCountry,
  countryName,
  searchCountries,
  sortCountries,
  suggestedCountries,
} from '@/utils/countries';

defineOptions({ inheritAttrs: false });

const {
  label,
  countries = COUNTRY_CODES,
  suggested = [],
  multiple = false,
  disable = false,
  readonly = false,
} = defineProps<{
  label: string;
  /** The countries that may be chosen; every country by default. */
  countries?: readonly string[];
  /** Likely choices, most likely first, offered above the full list. */
  suggested?: readonly (string | null | undefined)[];
  multiple?: boolean;
  disable?: boolean;
  readonly?: boolean;
}>();

const model = defineModel<string | string[] | undefined | null>();

const { t, locale } = useI18n();
const quasar = useQuasar();
const select = useTemplateRef<QSelect>('select');

const useDialog = computed<boolean>(() => quasar.screen.xs);
const dialogOpen = ref(false);

// The selection as a list, whichever kind of value the model holds.
const chosen = computed<string[]>({
  get: () => {
    if (Array.isArray(model.value)) {
      return model.value;
    }
    return model.value ? [model.value] : [];
  },
  set: (codes) => {
    model.value = multiple ? codes : codes[0];
  },
});

/* ------------------------------------------------------------- dropdown */

interface Option {
  value: string;
  label: string;
  header?: boolean;
  disable?: boolean;
}

const needle = ref('');
// Taken as the menu opens: rows must not jump while they are ticked.
const offered = ref<string[]>([]);

function takeSuggestions() {
  offered.value = suggestedCountries(
    chosen.value,
    [...suggested, browserCountry()],
    countries,
  );
}

const options = computed<Option[]>(() => {
  const toOption = (code: string): Option => ({
    value: code,
    label: countryName(code, locale.value),
  });
  if (needle.value) {
    return searchCountries(countries, needle.value, locale.value).map(toOption);
  }

  const all = sortCountries(countries, locale.value).map(toOption);
  if (offered.value.length === 0) {
    return all;
  }

  const header = (key: string): Option => ({
    value: `header:${key}`,
    label: t(key),
    header: true,
    disable: true,
  });

  return [
    header('suggested'),
    ...offered.value.map(toOption),
    header('all'),
    ...all,
  ];
});

function onFilter(
  search: string,
  update: (fn: () => void, after?: (ref: QSelect) => void) => void,
) {
  update(
    () => {
      needle.value = search;
    },
    // Enter then picks the best match without reaching for the arrows.
    (ref) => {
      if (search !== '' && ref.options && ref.options.length > 0) {
        ref.setOptionIndex(-1);
        ref.moveOptionSelection(1, true);
      }
    },
  );
}

function onSelect(value: string | string[] | null) {
  model.value = value;
  if (multiple) {
    select.value?.updateInputValue('');
  }
}
</script>

<style scoped>
.country-select__control {
  min-height: 24px;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
  outline: none;
}

.country-select__control:disabled {
  cursor: inherit;
}
</style>

<i18n lang="yaml" locale="en">
suggested: 'Suggested'
all: 'All countries'
no_results: 'No matching country'
</i18n>

<i18n lang="yaml" locale="de">
suggested: 'Vorschläge'
all: 'Alle Länder'
no_results: 'Kein passendes Land'
</i18n>

<i18n lang="yaml" locale="fr">
suggested: 'Suggestions'
all: 'Tous les pays'
no_results: 'Aucun pays correspondant'
</i18n>

<i18n lang="yaml" locale="pl">
suggested: 'Sugerowane'
all: 'Wszystkie kraje'
no_results: 'Brak pasującego kraju'
</i18n>

<i18n lang="yaml" locale="cs">
suggested: 'Návrhy'
all: 'Všechny země'
no_results: 'Žádná odpovídající země'
</i18n>
