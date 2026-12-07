<template>
  <q-card
    flat
    class="language-card"
    data-test="dashboard-language-explorer"
  >
    <q-card-section>
      <dashboard-card-header
        icon="translate"
        tone="secondary"
        :title="t('title')"
        :caption="
          t('answered', {
            count: stats.answered.length,
            total: people.length,
          })
        "
      >
        <template #action>
          <div class="row items-center no-wrap">
            <m-btn-group
              connected
              :aria-label="t('audience.label')"
            >
              <m-btn
                v-for="option in AUDIENCES"
                :key="option"
                class="q-btn--toggle"
                :class="{ 'q-btn--selected': audience === option }"
                :aria-pressed="audience === option"
                :label="t(`audience.${option}`)"
                :data-test="`language-skills-audience-${option}`"
                primary
                no-caps
                @click="audience = option"
              />
            </m-btn-group>
            <m-btn
              :aria-label="t('collapse')"
              icon="unfold_less"
              class="q-ml-xs"
              primary
              text
              round
              @click="emit('collapse')"
            >
              <q-tooltip>{{ t('collapse') }}</q-tooltip>
            </m-btn>
          </div>
        </template>
      </dashboard-card-header>
    </q-card-section>

    <q-card-section
      v-if="stats.answered.length === 0"
      class="q-pt-none text-body2 text-on-surface-variant"
    >
      {{ t(`empty.${audience}`) }}
    </q-card-section>

    <template v-else>
      <!-- Who bridges between groups: the count here, the names on demand. -->
      <q-card-section
        v-if="multilingual"
        class="q-pt-none"
      >
        <q-item
          class="bridge-tile"
          clickable
          :disable="stats.bridgeSpeakers.length === 0"
          data-test="language-skills-bridge"
          @click="showBridgeSpeakers"
        >
          <q-item-section
            avatar
            class="bridge-count"
          >
            {{ stats.bridgeSpeakers.length }}
          </q-item-section>
          <q-item-section>
            <q-item-label class="text-weight-medium">
              {{ t('bridge.title', stats.bridgeSpeakers.length) }}
            </q-item-label>
            <q-item-label caption>{{ t('bridge.caption') }}</q-item-label>
          </q-item-section>
          <q-item-section
            v-if="stats.bridgeSpeakers.length > 0"
            side
          >
            <q-icon name="chevron_right" />
          </q-item-section>
        </q-item>
      </q-card-section>

      <!-- Levels per language, as answered; one hue, stronger with the level. -->
      <q-card-section class="q-pt-none">
        <div class="section-label">{{ t('levels') }}</div>
        <div
          v-for="row in stats.levels"
          :key="row.language"
          class="level-row"
          :data-test="`language-skills-levels-${row.language}`"
        >
          <div class="ellipsis">{{ row.name }}</div>
          <div class="level-bar">
            <div
              v-for="segment in [...row.segments].reverse()"
              :key="segment.level"
              class="level-segment"
              :class="`level-segment--${segment.level}`"
              :style="{ flexGrow: segment.count }"
            >
              <q-tooltip>
                {{ row.name }} · {{ segment.label }}: {{ segment.count }}
              </q-tooltip>
            </div>
          </div>
          <div class="level-count">
            {{ speakersOf(row.language).count }} /
            {{ speakersOf(row.language).total }}
            <q-tooltip>
              {{
                t('speakWell', {
                  count: speakersOf(row.language).count,
                  total: speakersOf(row.language).total,
                })
              }}
            </q-tooltip>
          </div>
        </div>
        <div class="legend row">
          <div
            v-for="level in STRONGEST_FIRST"
            :key="level"
            class="row items-center no-wrap"
          >
            <span
              class="legend-swatch"
              :class="`level-segment--${level}`"
            />
            <span class="text-caption text-on-surface-variant">
              {{ levelLabel(level) }}
            </span>
          </div>
        </div>
      </q-card-section>

      <!-- Who can talk in which language, by group: measured, never assumed
           from the group's country. -->
      <q-card-section
        v-if="multiGroup"
        class="q-pt-none"
      >
        <div class="section-label">{{ t('shared.title') }}</div>
        <div class="table-scroll">
          <table
            class="shared-table"
            data-test="language-skills-shared"
          >
            <colgroup>
              <col class="group-col" />
              <col
                v-for="language in stats.languages"
                :key="language"
              />
            </colgroup>
            <thead>
              <tr>
                <th />
                <th
                  v-for="language in stats.languages"
                  :key="language"
                  scope="col"
                >
                  <span>{{ nameOf(language) }}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in stats.groups"
                :key="row.group"
              >
                <th scope="row">
                  <div class="row items-center no-wrap q-gutter-x-xs">
                    <country-icon :country="row.group" />
                    <span class="ellipsis">
                      {{ countryName(row.group, locale) }}
                    </span>
                  </div>
                </th>
                <td
                  v-for="cell in row.cells"
                  :key="cell.language"
                  :class="{ 'cell--speaks': cell.share >= COMMON_SHARE }"
                >
                  {{ cell.total > 0 ? percent(cell.share) : '–' }}
                  <q-tooltip v-if="cell.total > 0">
                    {{
                      t('shared.cell', { count: cell.count, total: cell.total })
                    }}
                  </q-tooltip>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="text-caption text-on-surface-variant q-mt-xs">
          {{ t('shared.caption') }}
        </div>
      </q-card-section>
    </template>
  </q-card>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import { MBtnGroup } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtnGroup';
import type { Registration } from '@inscriva/common/entities';
import { LANGUAGE_LEVELS } from '@inscriva/common/utils';
import { countryName } from '@/utils/countries';
import {
  COMMON_SHARE,
  type LanguageShare,
  useLanguageSkills,
} from '@/composables/languageSkills';
import { useRegistrationHelper } from '@/composables/registrationHelper';
import { useEventDetailsStore } from '@/stores/event-details-store';
import DashboardCardHeader from '@/components/event/dashboard/DashboardCardHeader.vue';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import BridgeSpeakersDialog from '@/components/event/dashboard/dialogs/BridgeSpeakersDialog.vue';

const AUDIENCES = ['participants', 'staff'] as const;

// Bars start with the strongest level, so those who speak a language well
// read as one block from the left edge.
const STRONGEST_FIRST = [...LANGUAGE_LEVELS].reverse();
type Audience = (typeof AUDIENCES)[number];

const { participants, staff } = defineProps<{
  /** Accepted participants, as the demographics count them. */
  participants: Registration[];
  /** Accepted staff: every role but participant. */
  staff: Registration[];
}>();

const emit = defineEmits<{ collapse: [] }>();

const { t, n, locale } = useI18n();
const quasar = useQuasar();
const helper = useRegistrationHelper();
const eventDetailsStore = useEventDetailsStore();
const { groupLanguages, statistics, nameOf, levelLabel } = useLanguageSkills();

const audience = ref<Audience>('participants');

const people = computed<Registration[]>(() =>
  audience.value === 'staff' ? staff : participants,
);

const stats = computed(() =>
  statistics(people.value, (registration) => helper.group(registration)),
);

const multilingual = computed<boolean>(() => groupLanguages.value.length > 1);

const multiGroup = computed<boolean>(
  () => (eventDetailsStore.data?.countries.length ?? 0) > 1,
);

// How many speak a language well, shown at the end of its bar.
function speakersOf(language: string): LanguageShare {
  return (
    stats.value.speakers.find((cell) => cell.language === language) ?? {
      language,
      name: nameOf(language),
      count: 0,
      total: stats.value.answered.length,
      share: 0,
    }
  );
}

function showBridgeSpeakers(): void {
  quasar.dialog({
    component: BridgeSpeakersDialog,
    componentProps: {
      people: stats.value.answered,
      languages: stats.value.languages,
    },
  });
}

const percent = (share: number): string =>
  n(share, { style: 'percent', maximumFractionDigits: 0 });
</script>

<i18n lang="yaml" locale="en">
title: 'Language skills'
answered: '{count} of {total} answered'
collapse: 'Collapse'
levels: 'Levels'
speakWell: '{count} of {total} speak it well or better'
audience:
  label: 'Show'
  participants: 'Participants'
  staff: 'Staff'
empty:
  participants: 'No participant has answered the language skills question yet.'
  staff: 'No staff member has answered the language skills question yet.'
bridge:
  title: 'bridge speaker | bridge speakers'
  caption: 'speak at least two languages of the groups well'
shared:
  title: 'Who speaks what, by group'
  caption: 'Share of each group speaking the language well or better.'
  cell: '{count} of {total}'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Sprachkenntnisse'
answered: '{count} von {total} haben geantwortet'
collapse: 'Einklappen'
levels: 'Niveaus'
speakWell: '{count} von {total} sprechen sie mindestens gut'
audience:
  label: 'Anzeigen'
  participants: 'Teilnehmende'
  staff: 'Betreuende'
empty:
  participants: 'Noch niemand hat die Frage zu Sprachkenntnissen beantwortet.'
  staff: 'Noch keine Betreuenden haben die Frage zu Sprachkenntnissen beantwortet.'
bridge:
  title: 'Mehrsprachige Person | Mehrsprachige'
  caption: 'sprechen mindestens zwei Sprachen der Gruppen gut'
shared:
  title: 'Wer spricht was, nach Gruppe'
  caption: 'Anteil jeder Gruppe, der die Sprache mindestens gut spricht.'
  cell: '{count} von {total}'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Compétences linguistiques'
answered: '{count} sur {total} ont répondu'
collapse: 'Réduire'
levels: 'Niveaux'
speakWell: '{count} sur {total} la parlent au moins bien'
audience:
  label: 'Afficher'
  participants: 'Participants'
  staff: 'Encadrement'
empty:
  participants: 'Aucun participant n’a encore répondu à la question sur les langues.'
  staff: 'Personne dans l’encadrement n’a encore répondu à la question sur les langues.'
bridge:
  title: 'personne relais | personnes relais'
  caption: 'parlent bien au moins deux langues des groupes'
shared:
  title: 'Qui parle quoi, par groupe'
  caption: 'Part de chaque groupe qui parle la langue au moins bien.'
  cell: '{count} sur {total}'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Znajomość języków'
answered: 'Odpowiedziało {count} z {total}'
collapse: 'Zwiń'
levels: 'Poziomy'
speakWell: '{count} z {total} mówi nim co najmniej dobrze'
audience:
  label: 'Pokaż'
  participants: 'Uczestnicy'
  staff: 'Kadra'
empty:
  participants: 'Żaden uczestnik nie odpowiedział jeszcze na pytanie o znajomość języków.'
  staff: 'Nikt z kadry nie odpowiedział jeszcze na pytanie o znajomość języków.'
bridge:
  title: 'osoba łącząca | osoby łączące | osób łączących'
  caption: 'dobrze mówią co najmniej dwoma językami grup'
shared:
  title: 'Kto mówi jakim językiem, według grup'
  caption: 'Odsetek każdej grupy mówiący w danym języku co najmniej dobrze.'
  cell: '{count} z {total}'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Jazykové znalosti'
answered: 'Odpovědělo {count} z {total}'
collapse: 'Sbalit'
levels: 'Úrovně'
speakWell: '{count} z {total} jí mluví alespoň dobře'
audience:
  label: 'Zobrazit'
  participants: 'Účastníci'
  staff: 'Vedoucí'
empty:
  participants: 'Na otázku o jazykových znalostech zatím žádný účastník neodpověděl.'
  staff: 'Na otázku o jazykových znalostech zatím neodpověděl žádný vedoucí.'
bridge:
  title: 'zprostředkovatel | zprostředkovatelé | zprostředkovatelů'
  caption: 'dobře mluví alespoň dvěma jazyky skupin'
shared:
  title: 'Kdo mluví čím, podle skupin'
  caption: 'Podíl každé skupiny, který jazykem mluví alespoň dobře.'
  cell: '{count} z {total}'
</i18n>

<style scoped>
.language-card {
  border-radius: 28px;
  background: var(--md3-surface-container);
}

.section-label {
  margin-bottom: 8px;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--md3-on-surface-variant);
}

.bridge-tile {
  padding: 8px 16px;
  border-radius: 16px;
  background: var(--md3-surface-container-high);
  color: var(--md3-on-surface);
}

.bridge-count {
  min-width: 2ch;
  padding-right: 12px;
  font-size: 1.5rem;
  font-weight: 600;
  color: var(--md3-primary);
}

.level-row {
  display: grid;
  grid-template-columns: minmax(64px, 112px) minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
  font-size: 0.875rem;
  color: var(--md3-on-surface);
}

/* Strongest level first; segments separated by a 2px gap. */
.level-bar {
  display: flex;
  gap: 2px;
  height: 10px;
  overflow: hidden;
  border-radius: 4px;
}

.level-count {
  min-width: 5ch;
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  text-align: right;
  color: var(--md3-on-surface-variant);
  cursor: default;
}

.level-segment {
  flex-basis: 0;
  min-width: 4px;
}

.legend {
  gap: 4px 14px;
  margin-top: 4px;
}

.legend-swatch {
  width: 10px;
  height: 10px;
  margin-right: 6px;
  border-radius: 2px;
}

/* One hue, stronger with the level; none stays a visible neutral. */
.level-segment--none {
  background: var(--md3-outline-variant);
}

.level-segment--basic {
  background: color-mix(
    in srgb,
    var(--md3-primary) 35%,
    var(--md3-surface-container-high)
  );
}

.level-segment--good {
  background: color-mix(
    in srgb,
    var(--md3-primary) 60%,
    var(--md3-surface-container-high)
  );
}

.level-segment--fluent {
  background: color-mix(
    in srgb,
    var(--md3-primary) 80%,
    var(--md3-surface-container-high)
  );
}

.level-segment--native {
  background: var(--md3-primary);
}

.table-scroll {
  overflow-x: auto;
}

/* Even language columns; the group column takes what its names need. */
.shared-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0 2px;
  font-size: 0.875rem;
  color: var(--md3-on-surface);
}

.group-col {
  width: 34%;
}

.shared-table th,
.shared-table td {
  padding: 6px 10px;
  text-align: center;
  white-space: nowrap;
}

.shared-table thead th {
  padding-bottom: 4px;
  white-space: normal;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--md3-on-surface-variant);
  vertical-align: bottom;
}

.shared-table tbody th {
  overflow: hidden;
  font-weight: 500;
  text-align: left;
}

.shared-table tbody tr {
  background: var(--md3-surface-container-high);
}

.shared-table tbody tr th {
  border-radius: 12px 0 0 12px;
}

.shared-table tbody tr td:last-child {
  border-radius: 0 12px 12px 0;
}

.shared-table td {
  color: var(--md3-on-surface-variant);
}

/* Spoken across the group: the value reads stronger, the cell barely tinted. */
.cell--speaks {
  font-weight: 600;
  color: var(--md3-primary);
  background: color-mix(in srgb, var(--md3-primary) 10%, transparent);
}
</style>
