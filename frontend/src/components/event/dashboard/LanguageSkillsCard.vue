<template>
  <language-skills-explorer
    v-if="expanded"
    :participants
    :staff
    @collapse="expanded = false"
  />
  <q-card
    v-else
    flat
    class="summary-card"
    data-test="dashboard-language-skills"
  >
    <q-card-section>
      <dashboard-card-header
        icon="translate"
        tone="secondary"
        :title="t('title')"
      >
        <template #caption>
          <q-skeleton
            v-if="loading"
            type="text"
            width="40%"
          />
          <template v-else>
            {{
              t('answered', {
                count: participantStats.answered.length,
                total: participants.length,
              })
            }}
          </template>
        </template>
        <template #action>
          <m-btn
            :label="t('explore')"
            :disable="loading || !anyAnswered"
            icon="unfold_more"
            primary
            tonal
            no-caps
            data-test="dashboard-language-skills-explore"
            @click="expanded = true"
          />
        </template>
      </dashboard-card-header>
    </q-card-section>

    <q-card-section
      v-if="loading || participantStats.answered.length > 0"
      class="summary-section q-pt-none"
    >
      <div class="summary-grid">
        <div class="summary-tile">
          <div class="summary-label">{{ t('spoken') }}</div>
          <q-skeleton
            v-if="loading"
            type="text"
            width="70%"
          />
          <div
            v-else
            class="summary-value"
            data-test="language-skills-spoken"
          >
            {{ spokenSummary }}
          </div>
        </div>

        <!-- Opens the names; the count alone can't be acted on. -->
        <div
          v-if="multilingual"
          class="summary-tile"
          :class="{ 'summary-tile--link': canListBridgeSpeakers }"
          :role="canListBridgeSpeakers ? 'button' : undefined"
          :tabindex="canListBridgeSpeakers ? 0 : undefined"
          @click="showBridgeSpeakers"
          @keydown.enter.space.prevent="showBridgeSpeakers"
        >
          <q-icon
            v-if="canListBridgeSpeakers"
            name="chevron_right"
            size="18px"
            class="summary-chevron"
          />
          <div class="summary-label">{{ t('bridge') }}</div>
          <q-skeleton
            v-if="loading"
            type="text"
            width="50%"
          />
          <div
            v-else
            class="summary-value"
            data-test="language-skills-bridge"
          >
            {{ participantStats.bridgeSpeakers.length }}
          </div>
        </div>
      </div>
    </q-card-section>

    <q-card-section
      v-else
      class="q-pt-none text-body2 text-on-surface-variant"
    >
      {{ t('empty') }}
    </q-card-section>

    <!-- Only when it matters: a group language no staff member speaks. -->
    <q-card-section
      v-if="!loading && staffGaps.length > 0"
      class="q-pt-none"
    >
      <div
        class="staff-gap row items-center no-wrap"
        data-test="language-skills-staff-gap"
      >
        <q-icon
          name="warning"
          size="18px"
          class="q-mr-sm"
        />
        {{ t('staffGap', { languages: staffGaps.map(nameOf).join(', ') }) }}
      </div>
    </q-card-section>
  </q-card>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import type { Registration } from '@inscriva/common/entities';
import { useLanguageSkills } from '@/composables/languageSkills';
import { useRegistrationHelper } from '@/composables/registrationHelper';
import DashboardCardHeader from '@/components/event/dashboard/DashboardCardHeader.vue';
import LanguageSpeakersDialog from '@/components/event/dashboard/dialogs/LanguageSpeakersDialog.vue';
import LanguageSkillsExplorer from '@/components/event/dashboard/LanguageSkillsExplorer.vue';

// A digest; the explorer opens on demand.
const {
  participants,
  staff,
  loading = false,
} = defineProps<{
  /** Accepted participants, as the demographics count them. */
  participants: Registration[];
  /** Accepted staff: every role but participant. */
  staff: Registration[];
  loading?: boolean;
}>();

const { t, n } = useI18n();
const quasar = useQuasar();
const helper = useRegistrationHelper();
const { groupLanguages, statistics, nameOf } = useLanguageSkills();

const expanded = ref(false);

const groupOf = (registration: Registration) => helper.group(registration);

const participantStats = computed(() => statistics(participants, groupOf));
const staffStats = computed(() => statistics(staff, groupOf));

const multilingual = computed<boolean>(() => groupLanguages.value.length > 1);

const anyAnswered = computed<boolean>(
  () =>
    participantStats.value.answered.length > 0 ||
    staffStats.value.answered.length > 0,
);

const canListBridgeSpeakers = computed<boolean>(
  () => !loading && participantStats.value.bridgeSpeakers.length > 0,
);

function showBridgeSpeakers(): void {
  if (!canListBridgeSpeakers.value) {
    return;
  }
  quasar.dialog({
    component: LanguageSpeakersDialog,
    componentProps: {
      people: participantStats.value.answered,
      languages: participantStats.value.languages,
    },
  });
}

const percent = (share: number): string =>
  n(share, { style: 'percent', maximumFractionDigits: 0 });

// The group languages, then any other asked, with the share speaking it well.
const spokenSummary = computed<string>(() =>
  participantStats.value.speakers
    .map((cell) => `${cell.name} ${percent(cell.share)}`)
    .join(' · '),
);

// Judged only once a staff member answered: no answers is no gap.
const staffGaps = computed<string[]>(() => {
  if (!multilingual.value || staffStats.value.answered.length === 0) {
    return [];
  }
  return groupLanguages.value.filter(
    (language) =>
      !staffStats.value.speakers.some(
        (cell) => cell.language === language && cell.count > 0,
      ),
  );
});
</script>

<i18n lang="yaml" locale="en">
title: 'Language skills'
answered: '{count} of {total} participants answered'
explore: 'Explore'
empty: 'No participant has answered the language skills question yet.'
spoken: 'Speak well'
bridge: 'Bridge speakers'
staffGap: 'No staff member speaks {languages} well.'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Sprachkenntnisse'
answered: '{count} von {total} Teilnehmenden haben geantwortet'
explore: 'Erkunden'
empty: 'Noch niemand hat die Frage zu Sprachkenntnissen beantwortet.'
spoken: 'Sprechen gut'
bridge: 'Mehrsprachige'
staffGap: 'Niemand von den Betreuenden spricht gut {languages}.'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Compétences linguistiques'
answered: '{count} participants sur {total} ont répondu'
explore: 'Explorer'
empty: 'Aucun participant n’a encore répondu à la question sur les langues.'
spoken: 'Parlent bien'
bridge: 'Personnes relais'
staffGap: 'Personne dans l’encadrement ne parle bien : {languages}.'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Znajomość języków'
answered: 'Odpowiedziało {count} z {total} uczestników'
explore: 'Przeglądaj'
empty: 'Żaden uczestnik nie odpowiedział jeszcze na pytanie o znajomość języków.'
spoken: 'Mówią dobrze'
bridge: 'Osoby łączące'
staffGap: 'Nikt z kadry nie mówi dobrze w języku: {languages}.'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Jazykové znalosti'
answered: 'Odpovědělo {count} z {total} účastníků'
explore: 'Prozkoumat'
empty: 'Na otázku o jazykových znalostech zatím žádný účastník neodpověděl.'
spoken: 'Mluví dobře'
bridge: 'Zprostředkovatelé'
staffGap: 'Žádný vedoucí nemluví dobře jazykem: {languages}.'
</i18n>

<style scoped>
.summary-card {
  border-radius: 28px;
  background: var(--md3-surface-container);
}

.summary-section {
  container-type: inline-size;
}

.summary-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
}

.summary-tile {
  min-width: 0;
  padding: 10px 14px;
  background: var(--md3-surface);
  border-radius: 12px;
}

.summary-tile--link {
  position: relative;
  cursor: pointer;
  transition: background-color 150ms;
}

.summary-tile--link:hover,
.summary-tile--link:focus-visible {
  background: var(--md3-surface-container-high);
}

.summary-chevron {
  position: absolute;
  top: 50%;
  right: 10px;
  transform: translateY(-50%);
  color: var(--md3-on-surface-variant);
}

.summary-label {
  margin-bottom: 4px;
  color: var(--md3-on-surface-variant);
  font-size: 0.75rem;
  font-weight: 500;
}

.summary-value {
  color: var(--md3-on-surface);
  font-size: 0.875rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.staff-gap {
  padding: 8px 14px;
  border-radius: 12px;
  font-size: 0.875rem;
  background: var(--md3-warning-container);
  color: var(--md3-on-warning-container);
}

@container (min-width: 560px) {
  .summary-grid {
    grid-template-columns: 2fr 1fr;
  }
}
</style>
