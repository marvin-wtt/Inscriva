<template>
  <q-menu
    v-model="open"
    class="icon-picker__menu"
    :anchor
    :self
    :fit
    @show="search = ''"
  >
    <div class="icon-picker__panel column no-wrap">
      <q-input
        v-model="search"
        :placeholder="t('search')"
        data-test="icon-picker-search"
        autofocus
        clearable
        outlined
        rounded
        dense
      >
        <template #prepend>
          <q-icon name="search" />
        </template>
      </q-input>

      <div class="icon-picker__caption">
        {{ searching ? t('results', matches.length) : t('suggested') }}
      </div>

      <div
        v-if="icons.length > 0"
        class="icon-picker__grid"
      >
        <q-btn
          v-for="icon in icons"
          :key="icon"
          v-close-popup
          :icon
          :aria-label="iconLabel(icon)"
          :aria-pressed="icon === model"
          :class="{ 'icon-picker__option--selected': icon === model }"
          :data-test="`icon-picker-option-${icon}`"
          class="icon-picker__option"
          flat
          round
          @click="model = icon"
        >
          <q-tooltip :delay="400">{{ iconLabel(icon) }}</q-tooltip>
        </q-btn>
      </div>
      <div
        v-else
        class="icon-picker__empty"
      >
        {{ t('none') }}
      </div>

      <!-- The suggestions are a start, not the whole set. -->
      <div
        v-if="!searching || matches.length > icons.length"
        class="icon-picker__more row no-wrap items-center"
        data-test="icon-picker-more"
      >
        <q-icon
          name="manage_search"
          size="18px"
        />
        <span>
          {{
            searching
              ? t('refine', { shown: icons.length, total: n(matches.length) })
              : t('more', { n: n(ALL_ICONS_ROUNDED) })
          }}
        </span>
      </div>
    </div>
  </q-menu>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { QMenuProps } from 'quasar';
import { iconLabel, materialIconNames } from '@/utils/materialIcons';

// A grid of suggested icons, and a search over every Material icon for the
// rest. Placed inside the element that opens it, like any QMenu.
const {
  suggestions,
  anchor = 'bottom left',
  self = 'top left',
  fit = false,
} = defineProps<{
  /** Shown before anything is searched; names the font lacks are left out. */
  suggestions?: readonly string[] | undefined;
  anchor?: QMenuProps['anchor'];
  self?: QMenuProps['self'];
  fit?: boolean;
}>();

const model = defineModel<string | null | undefined>();
const open = defineModel<boolean>('open', { default: false });

const { t, n } = useI18n();

const search = ref<string>('');

const DEFAULT_SUGGESTIONS: readonly string[] = [
  'check_circle',
  'cancel',
  'schedule',
  'hourglass_top',
  'star',
  'flag',
  'favorite',
  'thumb_up',
  'thumb_down',
  'warning',
  'error',
  'info',
  'help',
  'priority_high',
  'block',
  'verified',
  'lock',
  'lock_open',
  'visibility',
  'visibility_off',
  'person',
  'group',
  'home',
  'directions_walk',
];

const MAX_RESULTS = 36;
const KNOWN_ICONS = new Set(materialIconNames);

// Rounded down, so the hint stays true as the icon font changes.
const ALL_ICONS_ROUNDED = Math.floor(materialIconNames.length / 100) * 100;

const needle = computed<string>(() =>
  search.value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_'),
);
const searching = computed<boolean>(() => needle.value !== '');

const matches = computed<string[]>(() =>
  materialIconNames
    .filter((icon) => icon.includes(needle.value))
    .sort(
      (a, b) =>
        Number(!a.startsWith(needle.value)) -
        Number(!b.startsWith(needle.value)),
    ),
);

const icons = computed<string[]>(() =>
  searching.value
    ? matches.value.slice(0, MAX_RESULTS)
    : (suggestions ?? DEFAULT_SUGGESTIONS).filter((icon) =>
        KNOWN_ICONS.has(icon),
      ),
);
</script>

<style scoped>
.icon-picker__panel {
  gap: 8px;
  width: 100%;
  min-width: 280px;
  max-width: 360px;
  padding: 12px;
}

.icon-picker__caption {
  padding: 0 4px;
  color: var(--md3-on-surface-variant);
  font-size: 0.75rem;
  font-weight: 500;
}

.icon-picker__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(40px, 1fr));
  gap: 4px;
}

/* Fixed, so the theme's button padding can't widen a column. */
.icon-picker__option {
  justify-self: center;
  width: 40px;
  height: 40px;
  min-width: 0;
  min-height: 0;
  padding: 0;
  color: var(--md3-on-surface-variant);
}

.icon-picker__option--selected {
  color: var(--md3-on-secondary-container);
  background: var(--md3-secondary-container);
}

.icon-picker__more {
  gap: 8px;
  padding: 8px 4px 0;
  border-top: 1px solid var(--md3-outline-variant);
  color: var(--md3-on-surface-variant);
  font-size: 0.75rem;
  line-height: 1.4;
}

.icon-picker__empty {
  padding: 16px 4px;
  color: var(--md3-on-surface-variant);
  text-align: center;
}
</style>

<i18n lang="yaml" locale="en">
search: 'Search icons (in English)'
suggested: 'Suggested'
results: 'No matches | 1 match | {n} matches'
none: 'No icon found. Try an English word such as "car" or "phone".'
more: 'Over {n} more icons: search for an English word such as "car" or "key"'
refine: 'Showing {shown} of {total}: type more to narrow it down'
</i18n>

<i18n lang="yaml" locale="de">
search: 'Symbole suchen (auf Englisch)'
suggested: 'Vorschläge'
results: 'Keine Treffer | 1 Treffer | {n} Treffer'
none: 'Kein Symbol gefunden. Versuche ein englisches Wort wie „car“ oder „phone“.'
more: 'Über {n} weitere Symbole: Suche nach einem englischen Wort wie „car“ oder „key“'
refine: '{shown} von {total} angezeigt: Tippe weiter, um einzugrenzen'
</i18n>

<i18n lang="yaml" locale="fr">
search: 'Rechercher des icônes (en anglais)'
suggested: 'Suggestions'
results: 'Aucun résultat | 1 résultat | {n} résultats'
none: 'Aucune icône trouvée. Essaie un mot anglais comme « car » ou « phone ».'
more: 'Plus de {n} autres icônes : cherche un mot anglais comme « car » ou « key »'
refine: '{shown} sur {total} affichées : précise ta recherche'
</i18n>

<i18n lang="yaml" locale="pl">
search: 'Szukaj ikon (po angielsku)'
suggested: 'Propozycje'
results: 'Wyniki: {n}'
none: 'Nie znaleziono ikony. Spróbuj angielskiego słowa, np. „car” lub „phone”.'
more: 'Ponad {n} innych ikon: wyszukaj angielskie słowo, np. „car” lub „key”'
refine: 'Wyświetlono {shown} z {total}: doprecyzuj wyszukiwanie'
</i18n>

<i18n lang="yaml" locale="cs">
search: 'Hledat ikony (anglicky)'
suggested: 'Návrhy'
results: 'Výsledky: {n}'
none: 'Žádná ikona nenalezena. Zkus anglické slovo, např. „car“ nebo „phone“.'
more: 'Přes {n} dalších ikon: hledej anglické slovo, např. „car“ nebo „key“'
refine: 'Zobrazeno {shown} z {total}: upřesni hledání'
</i18n>
