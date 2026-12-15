<template>
  <q-card
    flat
    class="health-card"
    data-test="health-summary-card"
  >
    <q-card-section>
      <dashboard-card-header
        icon="health_and_safety"
        tone="secondary"
        :title="t('title')"
        :action="{
          label: t('action.show'),
          icon: 'visibility',
          disable: loading || people.length === 0,
          dataTest: 'health-summary-show',
        }"
        @action="showDetails"
      >
        <template #caption>
          <q-skeleton
            v-if="loading"
            type="text"
            width="40%"
          />
          <template v-else-if="people.length === 0">{{ t('empty') }}</template>
          <template v-else>{{ t('summary', people.length) }}</template>
        </template>
        <!-- Details only on request: the dashboard is often on a shared screen. -->
      </dashboard-card-header>
    </q-card-section>
  </q-card>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import type { EventDetails } from '@inscriva/common/entities';
import DashboardCardHeader from '@/components/event/dashboard/DashboardCardHeader.vue';
import HealthSummaryDialog from '@/components/event/dashboard/dialogs/HealthSummaryDialog.vue';
import { useHealthSummary } from '@/components/event/dashboard/healthSummary';

// Only how many people gave details; who and what opens in a panel.
const { event, loading = false } = defineProps<{
  event: Pick<EventDetails, 'form' | 'countries'>;
  loading?: boolean;
}>();

const { t } = useI18n();
const quasar = useQuasar();

const people = useHealthSummary(() => event);

function showDetails() {
  quasar.dialog({
    component: HealthSummaryDialog,
    componentProps: { event },
  });
}
</script>

<style scoped>
.health-card {
  border-radius: 28px;
  background: var(--md3-surface-container);
}
</style>

<i18n lang="yaml" locale="en">
title: 'Health summary'
empty: 'No health, allergy or diet information given'
summary: '{n} person with health or diet details | {n} people with health or diet details'
action:
  show: 'Show'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Gesundheitsübersicht'
empty: 'Keine Angaben zu Gesundheit, Allergien oder Ernährung'
summary: '{n} Person mit Angaben zu Gesundheit oder Ernährung | {n} Personen mit Angaben zu Gesundheit oder Ernährung'
action:
  show: 'Anzeigen'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Résumé santé'
empty: 'Aucune information sur la santé, les allergies ou le régime'
summary: '{n} personne avec des informations de santé ou de régime | {n} personnes avec des informations de santé ou de régime'
action:
  show: 'Afficher'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Podsumowanie zdrowotne'
empty: 'Brak informacji o zdrowiu, alergiach lub diecie'
summary: 'Osoby z informacjami o zdrowiu lub diecie: {n}'
action:
  show: 'Pokaż'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Zdravotní přehled'
empty: 'Žádné údaje o zdraví, alergiích ani stravě'
summary: 'Osoby s údaji o zdraví nebo stravě: {n}'
action:
  show: 'Zobrazit'
</i18n>
