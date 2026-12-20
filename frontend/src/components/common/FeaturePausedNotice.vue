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
  events: '{app} isn’t taking new events at the moment. Existing events keep working.'
  uploads: '{app} has paused file uploads for now, so no files can be uploaded or attached. Please try again later.'
  messages: '{app} has paused sending messages and newsletters for now. Automatic emails such as confirmations still go out.'
  receiptScan: '{app} has paused receipt scanning for now. Expenses can still be entered by hand.'
  translation: '{app} has paused automatic translation for now. Texts can still be translated by hand.'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Auf {app} pausiert'
message:
  signup: '{app} nimmt derzeit keine neuen Konten an. Bitte versuche es später erneut.'
  registrations: '{app} hat Anmeldungen für alle Veranstaltungen vorübergehend pausiert. Das haben nicht die Veranstalter entschieden. Bitte versuche es später erneut.'
  organizations: '{app} nimmt derzeit keine neuen Organisationen an. Bitte versuche es später erneut.'
  newsletterSignups: '{app} hat Anmeldungen für alle Newsletter vorübergehend pausiert. Das hat nicht die Organisation des Newsletters entschieden. Bitte versuche es später erneut.'
  events: '{app} nimmt derzeit keine neuen Veranstaltungen an. Bestehende Veranstaltungen funktionieren weiter.'
  uploads: '{app} hat Datei-Uploads vorübergehend pausiert, daher können keine Dateien hochgeladen oder angehängt werden. Bitte versuche es später erneut.'
  messages: '{app} hat das Versenden von Nachrichten und Newslettern vorübergehend pausiert. Automatische E-Mails wie Bestätigungen werden weiter verschickt.'
  receiptScan: '{app} hat das Auslesen von Belegen vorübergehend pausiert. Ausgaben können weiterhin von Hand erfasst werden.'
  translation: '{app} hat die automatische Übersetzung vorübergehend pausiert. Texte können weiterhin von Hand übersetzt werden.'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Suspendu sur {app}'
message:
  signup: '{app} n’accepte pas de nouveaux comptes pour le moment. Veuillez réessayer plus tard.'
  registrations: '{app} a suspendu les inscriptions à tous les événements pour le moment. Ce n’est pas une décision des organisateurs. Veuillez réessayer plus tard.'
  organizations: '{app} n’accepte pas de nouvelles organisations pour le moment. Veuillez réessayer plus tard.'
  newsletterSignups: '{app} a suspendu les inscriptions à toutes les newsletters pour le moment. Ce n’est pas une décision de l’organisation de la newsletter. Veuillez réessayer plus tard.'
  events: '{app} n’accepte pas de nouveaux événements pour le moment. Les événements existants continuent de fonctionner.'
  uploads: '{app} a suspendu l’envoi de fichiers pour le moment : aucun fichier ne peut être téléversé ni joint. Veuillez réessayer plus tard.'
  messages: '{app} a suspendu l’envoi de messages et de newsletters pour le moment. Les e-mails automatiques comme les confirmations partent toujours.'
  receiptScan: '{app} a suspendu la lecture des justificatifs pour le moment. Les dépenses peuvent toujours être saisies à la main.'
  translation: '{app} a suspendu la traduction automatique pour le moment. Les textes peuvent toujours être traduits à la main.'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Wstrzymane w {app}'
message:
  signup: '{app} obecnie nie przyjmuje nowych kont. Spróbuj ponownie później.'
  registrations: 'Zgłoszenia na wszystkie wydarzenia w {app} są tymczasowo wstrzymane. Nie jest to decyzja organizatorów. Spróbuj ponownie później.'
  organizations: '{app} obecnie nie przyjmuje nowych organizacji. Spróbuj ponownie później.'
  newsletterSignups: 'Zapisy do wszystkich newsletterów w {app} są tymczasowo wstrzymane. Nie jest to decyzja organizacji prowadzącej newsletter. Spróbuj ponownie później.'
  events: '{app} obecnie nie przyjmuje nowych wydarzeń. Istniejące wydarzenia działają dalej.'
  uploads: 'Przesyłanie plików w {app} jest tymczasowo wstrzymane, więc nie można przesyłać ani załączać plików. Spróbuj ponownie później.'
  messages: 'Wysyłanie wiadomości i newsletterów w {app} jest tymczasowo wstrzymane. Automatyczne e-maile, np. potwierdzenia, są nadal wysyłane.'
  receiptScan: 'Odczytywanie paragonów w {app} jest tymczasowo wstrzymane. Wydatki nadal można wprowadzać ręcznie.'
  translation: 'Automatyczne tłumaczenie w {app} jest tymczasowo wstrzymane. Teksty nadal można tłumaczyć ręcznie.'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Pozastaveno na {app}'
message:
  signup: '{app} momentálně nepřijímá nové účty. Zkuste to prosím později.'
  registrations: 'Přihlášky na všechny akce na {app} jsou dočasně pozastaveny. Nerozhodli o tom pořadatelé. Zkuste to prosím později.'
  organizations: '{app} momentálně nepřijímá nové organizace. Zkuste to prosím později.'
  newsletterSignups: 'Přihlášky ke všem newsletterům na {app} jsou dočasně pozastaveny. Nerozhodla o tom organizace newsletteru. Zkuste to prosím později.'
  events: '{app} momentálně nepřijímá nové akce. Stávající akce fungují dál.'
  uploads: 'Nahrávání souborů na {app} je dočasně pozastaveno, takže nelze nahrávat ani přikládat soubory. Zkuste to prosím později.'
  messages: 'Odesílání zpráv a newsletterů na {app} je dočasně pozastaveno. Automatické e-maily, jako jsou potvrzení, se odesílají dál.'
  receiptScan: 'Čtení účtenek na {app} je dočasně pozastaveno. Výdaje lze dál zadávat ručně.'
  translation: 'Automatický překlad na {app} je dočasně pozastaven. Texty lze dál překládat ručně.'
</i18n>
