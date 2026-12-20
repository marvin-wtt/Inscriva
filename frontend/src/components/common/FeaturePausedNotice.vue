<template>
  <q-banner
    v-if="pause"
    rounded
    class="bg-surface-container-high text-on-surface"
    data-test="feature-paused-notice"
  >
    <template #avatar>
      <q-icon
        name="pause_circle"
        color="primary"
      />
    </template>
    <div class="text-subtitle2">{{ t('title', { app }) }}</div>
    <!-- Always said, so nobody takes it for an organizer's decision; the
         administrators' note comes on top of it, not instead. -->
    <div class="text-body2 text-on-surface-variant">
      {{ t(`message.${feature}`, { app }) }}
    </div>
    <div
      v-if="pause.note"
      class="text-body2 q-mt-xs"
      data-test="feature-paused-note"
    >
      {{ to(pause.note) }}
    </div>
  </q-banner>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PausableFeature } from '@inscriva/common/feature-pause';
import { useFeaturePauseStore } from '@/stores/feature-pause-store';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { appName } from '@/utils/appName';

const { feature } = defineProps<{
  feature: PausableFeature;
}>();

const { t } = useI18n();
const { to } = useObjectTranslation();
const featurePauseStore = useFeaturePauseStore();
const app = appName();

// Renders nothing while the feature runs, so a page can place it unconditionally.
const pause = computed(() => featurePauseStore.pauseOf(feature));
</script>

<i18n lang="yaml" locale="en">
title: 'Paused on {app}'
message:
  signup: '{app} isn’t taking new accounts at the moment. Please try again later.'
  registrations: '{app} has paused registrations for all events for now. This wasn’t decided by the organizers. Please try again later.'
  organizations: '{app} isn’t taking new organizations at the moment. Please try again later.'
  newsletterSignups: '{app} has paused sign-ups for all newsletters for now. This wasn’t decided by the newsletter’s organization. Please try again later.'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Auf {app} pausiert'
message:
  signup: '{app} nimmt derzeit keine neuen Konten an. Bitte versuche es später erneut.'
  registrations: '{app} hat Anmeldungen für alle Veranstaltungen vorübergehend pausiert. Das haben nicht die Veranstalter entschieden. Bitte versuche es später erneut.'
  organizations: '{app} nimmt derzeit keine neuen Organisationen an. Bitte versuche es später erneut.'
  newsletterSignups: '{app} hat Anmeldungen für alle Newsletter vorübergehend pausiert. Das hat nicht die Organisation des Newsletters entschieden. Bitte versuche es später erneut.'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Suspendu sur {app}'
message:
  signup: '{app} n’accepte pas de nouveaux comptes pour le moment. Veuillez réessayer plus tard.'
  registrations: '{app} a suspendu les inscriptions à tous les événements pour le moment. Ce n’est pas une décision des organisateurs. Veuillez réessayer plus tard.'
  organizations: '{app} n’accepte pas de nouvelles organisations pour le moment. Veuillez réessayer plus tard.'
  newsletterSignups: '{app} a suspendu les inscriptions à toutes les newsletters pour le moment. Ce n’est pas une décision de l’organisation de la newsletter. Veuillez réessayer plus tard.'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Wstrzymane w {app}'
message:
  signup: '{app} obecnie nie przyjmuje nowych kont. Spróbuj ponownie później.'
  registrations: 'Zgłoszenia na wszystkie wydarzenia w {app} są tymczasowo wstrzymane. Nie jest to decyzja organizatorów. Spróbuj ponownie później.'
  organizations: '{app} obecnie nie przyjmuje nowych organizacji. Spróbuj ponownie później.'
  newsletterSignups: 'Zapisy do wszystkich newsletterów w {app} są tymczasowo wstrzymane. Nie jest to decyzja organizacji prowadzącej newsletter. Spróbuj ponownie później.'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Pozastaveno na {app}'
message:
  signup: '{app} momentálně nepřijímá nové účty. Zkuste to prosím později.'
  registrations: 'Přihlášky na všechny akce na {app} jsou dočasně pozastaveny. Nerozhodli o tom pořadatelé. Zkuste to prosím později.'
  organizations: '{app} momentálně nepřijímá nové organizace. Zkuste to prosím později.'
  newsletterSignups: 'Přihlášky ke všem newsletterům na {app} jsou dočasně pozastaveny. Nerozhodla o tom organizace newsletteru. Zkuste to prosím později.'
</i18n>
