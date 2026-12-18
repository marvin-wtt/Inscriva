<template>
  <div class="country-list column no-wrap">
    <q-input
      v-model="query"
      :placeholder="t('search')"
      :autofocus
      class="q-px-md q-py-sm"
      dense
      outlined
      rounded
      clearable
      data-test="country-search"
      @keydown.enter.prevent="chooseFirstMatch"
    >
      <template #prepend>
        <q-icon name="search" />
      </template>
    </q-input>

    <q-list
      class="country-list__rows"
      role="listbox"
      :aria-multiselectable="multiple"
    >
      <template
        v-for="section in sections"
        :key="section.key"
      >
        <q-item-label
          v-if="section.label"
          header
        >
          {{ section.label }}
        </q-item-label>
        <q-item
          v-for="code in section.codes"
          :key="`${section.key}-${code}`"
          clickable
          role="option"
          :aria-selected="selected.includes(code)"
          :data-test="`country-option-${code}`"
          @click="emit('toggle', code)"
        >
          <q-item-section avatar>
            <country-icon
              :country="code"
              alt=""
            />
          </q-item-section>
          <q-item-section>{{ countryName(code, locale) }}</q-item-section>
          <q-item-section side>
            <q-icon
              :name="markerIcon(code)"
              :color="selected.includes(code) ? 'primary' : undefined"
              size="20px"
            />
          </q-item-section>
        </q-item>
      </template>

      <q-item v-if="sections.length === 0">
        <q-item-section class="text-on-surface-variant">
          {{ t('no_results') }}
        </q-item-section>
      </q-item>
    </q-list>
  </div>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import {
  browserCountry,
  countryName,
  searchCountries,
  sortCountries,
  suggestedCountries,
} from '@/utils/countries';

const {
  countries,
  selected,
  suggested = [],
  multiple = false,
  autofocus = false,
} = defineProps<{
  /** The countries that may be chosen. */
  countries: readonly string[];
  selected: readonly string[];
  /** Likely choices, most likely first, offered above the full list. */
  suggested?: readonly (string | null | undefined)[];
  multiple?: boolean;
  autofocus?: boolean;
}>();

const emit = defineEmits<{
  toggle: [code: string];
}>();

const { t, locale } = useI18n();

const query = ref<string | null>('');

interface Section {
  key: string;
  label?: string;
  codes: string[];
}

// Taken once, as the list opens: rows must not jump while they are ticked.
const offered = suggestedCountries(
  selected,
  [...suggested, browserCountry()],
  countries,
);

const sorted = computed<string[]>(() => sortCountries(countries, locale.value));

// A search shows its matches alone; otherwise the suggestions head the list
// and stay in it too, so a country is also where the alphabet puts it.
const sections = computed<Section[]>(() => {
  if (query.value?.trim()) {
    const matches = searchCountries(countries, query.value, locale.value);

    return matches.length > 0 ? [{ key: 'results', codes: matches }] : [];
  }
  if (offered.length === 0) {
    return [{ key: 'all', codes: sorted.value }];
  }

  return [
    { key: 'suggested', label: t('suggested'), codes: offered },
    { key: 'all', label: t('all'), codes: sorted.value },
  ];
});

function markerIcon(code: string): string {
  const isSelected = selected.includes(code);
  if (multiple) {
    return isSelected ? 'check_box' : 'check_box_outline_blank';
  }

  return isSelected ? 'check' : '';
}

function chooseFirstMatch() {
  const first = sections.value[0]?.codes[0];
  if (query.value?.trim() && first) {
    emit('toggle', first);
    query.value = '';
  }
}
</script>

<style scoped>
.country-list__rows {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}
</style>

<i18n lang="yaml" locale="en">
search: 'Search country'
suggested: 'Suggested'
all: 'All countries'
no_results: 'No matching country'
</i18n>

<i18n lang="yaml" locale="de">
search: 'Land suchen'
suggested: 'Vorschläge'
all: 'Alle Länder'
no_results: 'Kein passendes Land'
</i18n>

<i18n lang="yaml" locale="fr">
search: 'Rechercher un pays'
suggested: 'Suggestions'
all: 'Tous les pays'
no_results: 'Aucun pays correspondant'
</i18n>

<i18n lang="yaml" locale="pl">
search: 'Szukaj kraju'
suggested: 'Sugerowane'
all: 'Wszystkie kraje'
no_results: 'Brak pasującego kraju'
</i18n>

<i18n lang="yaml" locale="cs">
search: 'Hledat zemi'
suggested: 'Návrhy'
all: 'Všechny země'
no_results: 'Žádná odpovídající země'
</i18n>
