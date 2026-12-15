<template>
  <q-banner
    class="bg-tertiary-container text-on-tertiary-container rounded-lg q-ma-md"
    data-test="second-factor-banner"
  >
    <template #avatar>
      <q-icon name="key" />
    </template>
    {{ t('message', { date: d(deadline, 'date') }) }}
    <template #action>
      <m-btn
        :label="t('action')"
        :to="{ name: 'settings.security' }"
        color="tertiary"
        text
        rounded
        no-caps
      />
    </template>
  </q-banner>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';

defineProps<{
  deadline: Date;
}>();

const { t, d } = useI18n();
</script>

<i18n lang="yaml" locale="en">
message: 'Add a passkey or two-factor authentication by {date}. After that, events, newsletters and organizations stay locked until you do.'
action: 'Set up now'
</i18n>

<i18n lang="yaml" locale="de">
message: 'Füge bis {date} einen Passkey oder Zwei-Faktor-Authentifizierung hinzu. Danach bleiben Veranstaltungen, Newsletter und Organisationen gesperrt, bis du es tust.'
action: 'Jetzt einrichten'
</i18n>

<i18n lang="yaml" locale="fr">
message: 'Ajoutez une clé d’accès ou l’authentification à deux facteurs avant le {date}. Ensuite, les événements, newsletters et organisations resteront verrouillés jusqu’à ce que vous le fassiez.'
action: 'Configurer maintenant'
</i18n>

<i18n lang="yaml" locale="pl">
message: 'Dodaj klucz dostępu lub uwierzytelnianie dwuskładnikowe do {date}. Potem wydarzenia, newslettery i organizacje pozostaną zablokowane, dopóki tego nie zrobisz.'
action: 'Skonfiguruj teraz'
</i18n>

<i18n lang="yaml" locale="cs">
message: 'Přidejte přístupový klíč nebo dvoufázové ověření do {date}. Poté zůstanou akce, newslettery a organizace uzamčené, dokud to neuděláte.'
action: 'Nastavit nyní'
</i18n>
