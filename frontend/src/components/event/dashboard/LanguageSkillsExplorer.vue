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
      <!-- Levels as answered, in total or per group: measured, never assumed
           from a group's country. -->
      <q-card-section class="q-pt-none">
        <div class="section-head row items-center no-wrap">
          <div class="section-label col">{{ t('levels') }}</div>
          <m-btn-group
            v-if="multiGroup"
            connected
            :aria-label="t('view.label')"
          >
            <m-btn
              v-for="option in VIEWS"
              :key="option"
              class="q-btn--toggle"
              :class="{ 'q-btn--selected': view === option }"
              :aria-pressed="view === option"
              :label="t(`view.${option}`)"
              :data-test="`language-skills-view-${option}`"
              size="sm"
              primary
              no-caps
              @click="view = option"
            />
          </m-btn-group>
        </div>

        <template v-if="byGroup">
          <div
            v-for="block in stats.levelsByGroup"
            :key="block.language"
            class="language-block"
            :data-test="`language-skills-levels-${block.language}`"
          >
            <div class="language-head row items-baseline no-wrap">
              <span class="col ellipsis">{{ block.name }}</span>
              <span class="level-count">
                {{ block.speakers.count }} / {{ block.speakers.total }}
                <q-tooltip>{{ speakWell(block.speakers) }}</q-tooltip>
              </span>
            </div>
            <div
              v-for="row in block.groups"
              :key="row.group"
              class="level-row level-row--group"
            >
              <country-icon
                :country="row.group"
                class="group-flag"
              >
                <q-tooltip>{{ countryName(row.group, locale) }}</q-tooltip>
              </country-icon>
              <level-bar
                v-if="row.speakers.total > 0"
                :name="`${block.name} · ${countryName(row.group, locale)}`"
                :segments="row.segments"
              />
              <div
                v-else
                class="level-bar level-bar--empty"
              />
              <span class="level-count">
                {{ row.speakers.total > 0 ? percent(row.speakers.share) : '–' }}
                <q-tooltip v-if="row.speakers.total > 0">
                  {{ speakWell(row.speakers) }}
                </q-tooltip>
              </span>
            </div>
          </div>
        </template>

        <template v-else>
          <div
            v-for="(row, index) in stats.levels"
            :key="row.language"
            class="level-row"
            :data-test="`language-skills-levels-${row.language}`"
          >
            <div class="ellipsis">{{ row.name }}</div>
            <level-bar
              :name="row.name"
              :segments="row.segments"
            />
            <span
              v-if="stats.speakers[index]"
              class="level-count"
            >
              {{ stats.speakers[index].count }} /
              {{ stats.speakers[index].total }}
              <q-tooltip>{{ speakWell(stats.speakers[index]) }}</q-tooltip>
            </span>
          </div>
        </template>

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

      <!-- Who speaks which languages well, together: one chip per set of two
           or more, each opening its people and those speaking more besides. -->
      <q-card-section
        v-if="multilingualCombinations.length > 0"
        class="q-pt-none"
      >
        <div class="section-label">{{ t('combinations.title') }}</div>
        <div
          class="combinations row"
          data-test="language-skills-combinations"
        >
          <filter-chip
            v-for="combination in multilingualCombinations"
            :key="combination.languages.join()"
            clickable
            :data-test="`language-skills-combination-${combination.languages.join('-')}`"
            @click="showSpeakers(combination.languages)"
          >
            {{ combination.languages.map(nameOf).join(' + ') }}
            <span class="combination-count">{{ combination.count }}</span>
          </filter-chip>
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
  type LanguageShare,
  useLanguageSkills,
} from '@/composables/languageSkills';
import { useRegistrationHelper } from '@/composables/registrationHelper';
import { useEventDetailsStore } from '@/stores/event-details-store';
import DashboardCardHeader from '@/components/event/dashboard/DashboardCardHeader.vue';
import LevelBar from '@/components/event/dashboard/LanguageLevelBar.vue';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import FilterChip from '@/components/common/FilterChip.vue';
import LanguageSpeakersDialog from '@/components/event/dashboard/dialogs/LanguageSpeakersDialog.vue';

const AUDIENCES = ['participants', 'staff'] as const;
type Audience = (typeof AUDIENCES)[number];

const VIEWS = ['total', 'byGroup'] as const;
type View = (typeof VIEWS)[number];

// The legend reads as the bars do: strongest level first.
const STRONGEST_FIRST = [...LANGUAGE_LEVELS].reverse();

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
const { statistics, nameOf, levelLabel } = useLanguageSkills();

const audience = ref<Audience>('participants');
const view = ref<View>('total');

const people = computed<Registration[]>(() =>
  audience.value === 'staff' ? staff : participants,
);

const stats = computed(() =>
  statistics(people.value, (registration) => helper.group(registration)),
);

const multiGroup = computed<boolean>(
  () => (eventDetailsStore.data?.countries.length ?? 0) > 1,
);

// Per group only where there are groups to tell apart.
const byGroup = computed<boolean>(
  () => multiGroup.value && view.value === 'byGroup',
);

// Sets of one say little the bars don't; the largest groups first.
const multilingualCombinations = computed(() =>
  stats.value.combinations
    .filter((combination) => combination.languages.length > 1)
    .sort((a, b) => b.count - a.count),
);

function speakWell(share: LanguageShare): string {
  return t('speakWell', { count: share.count, total: share.total });
}

function showSpeakers(languages: string[]): void {
  if (languages.length === 0) {
    return;
  }
  quasar.dialog({
    component: LanguageSpeakersDialog,
    componentProps: {
      people: stats.value.answered,
      languages: stats.value.languages,
      initial: languages,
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
view:
  label: 'Levels'
  byGroup: 'By group'
  total: 'Total'
empty:
  participants: 'No participant has answered the language skills question yet.'
  staff: 'No staff member has answered the language skills question yet.'
combinations:
  title: 'Speak well, together'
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
view:
  label: 'Niveaus'
  byGroup: 'Nach Gruppe'
  total: 'Gesamt'
empty:
  participants: 'Noch niemand hat die Frage zu Sprachkenntnissen beantwortet.'
  staff: 'Noch keine Betreuenden haben die Frage zu Sprachkenntnissen beantwortet.'
combinations:
  title: 'Sprechen gut zusammen'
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
view:
  label: 'Niveaux'
  byGroup: 'Par groupe'
  total: 'Total'
empty:
  participants: 'Aucun participant n’a encore répondu à la question sur les langues.'
  staff: 'Personne dans l’encadrement n’a encore répondu à la question sur les langues.'
combinations:
  title: 'Parlent bien ensemble'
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
view:
  label: 'Poziomy'
  byGroup: 'Według grup'
  total: 'Łącznie'
empty:
  participants: 'Żaden uczestnik nie odpowiedział jeszcze na pytanie o znajomość języków.'
  staff: 'Nikt z kadry nie odpowiedział jeszcze na pytanie o znajomość języków.'
combinations:
  title: 'Mówią dobrze łącznie'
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
view:
  label: 'Úrovně'
  byGroup: 'Podle skupin'
  total: 'Celkem'
empty:
  participants: 'Na otázku o jazykových znalostech zatím žádný účastník neodpověděl.'
  staff: 'Na otázku o jazykových znalostech zatím neodpověděl žádný vedoucí.'
combinations:
  title: 'Mluví dobře zároveň'
</i18n>

<style scoped>
.language-card {
  border-radius: 28px;
  background: var(--md3-surface-container);
}

.section-head {
  gap: 8px;
  margin-bottom: 8px;
}

.section-label {
  margin-bottom: 8px;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--md3-on-surface-variant);
}

.section-head .section-label {
  margin-bottom: 0;
}

.language-block + .language-block {
  margin-top: 10px;
}

.language-head {
  gap: 12px;
  margin-bottom: 4px;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--md3-on-surface);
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

/* Under its language: a flag instead of a name. */
.level-row--group {
  grid-template-columns: 24px minmax(0, 1fr) auto;
  margin-bottom: 6px;
  padding-left: 4px;
}

.group-flag {
  font-size: 0.75rem;
  cursor: default;
}

.level-bar--empty {
  height: 10px;
  border-radius: 4px;
  background: var(--md3-surface-container-high);
}

.level-count {
  min-width: 5ch;
  font-size: 0.8125rem;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
  text-align: right;
  color: var(--md3-on-surface-variant);
  cursor: default;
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

/* The same steps as the bars: one hue, stronger with the level. */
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

.combinations {
  gap: 8px;
}

.combination-count {
  margin-left: 8px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--md3-on-surface);
}
</style>
