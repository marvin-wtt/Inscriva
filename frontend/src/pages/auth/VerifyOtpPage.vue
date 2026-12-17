<template>
  <auth-panel
    icon="verified_user"
    :title="t('title')"
    :description="useRecovery ? t('recovery.description') : t('description')"
    :back="{ name: 'login', query: route.query }"
    :error
    data-test="totp-form"
    @submit="verify"
  >
    <otp-input
      v-if="!useRecovery"
      v-model="otp"
      :length="6"
      :disable="loading"
      required
      data-test="totp"
    />

    <q-input
      v-else
      v-model="recoveryCode"
      :label="t('recovery.label')"
      :disable="loading"
      autocomplete="one-time-code"
      outlined
      rounded
      autofocus
      data-test="recovery-code"
    >
      <template #prepend>
        <q-icon name="vpn_key" />
      </template>
    </q-input>

    <template #actions>
      <m-btn
        :label="t('action.verify')"
        type="submit"
        :loading
        color="primary"
        size="lg"
        data-test="submit"
        rounded
        unelevated
      />
      <m-btn
        :label="useRecovery ? t('recovery.useApp') : t('recovery.useCode')"
        color="primary"
        data-test="recovery-toggle"
        rounded
        flat
        no-caps
        @click="toggleRecovery"
      />
    </template>
  </auth-panel>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/stores/auth-store';
import { storeToRefs } from 'pinia';
import OtpInput from '@/components/auth/OtpInput.vue';
import { useRoute } from 'vue-router';
import AuthPanel from '@/components/auth/AuthPanel.vue';

const { t } = useI18n();
const route = useRoute();

const authStore = useAuthStore();
const { isLoading: loading, error } = storeToRefs(authStore);

const otp = ref<string>('');
const recoveryCode = ref<string>('');
const useRecovery = ref<boolean>(false);

authStore.reset();

function toggleRecovery() {
  useRecovery.value = !useRecovery.value;
  authStore.reset();
}

function verify() {
  const code = useRecovery.value ? recoveryCode.value.trim() : otp.value;
  void authStore.verifyOtp(code);
}
</script>

<i18n lang="yaml" locale="en">
title: 'Two-step verification'

description: 'To proceed, open your authenticator app and enter the 6-digit code displayed.'

recovery:
  description: 'Enter one of your recovery codes to sign in.'
  label: 'Recovery code'
  useCode: 'Use a recovery code instead'
  useApp: 'Use your authenticator app instead'

action:
  verify: 'Verify'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Bestätigung in zwei Schritten'

description: 'Um fortzufahren, öffne deine Authentifizierungs-App und gib den angezeigten 6-stelligen Code ein.'

recovery:
  description: 'Gib einen deiner Wiederherstellungscodes ein, um dich anzumelden.'
  label: 'Wiederherstellungscode'
  useCode: 'Stattdessen einen Wiederherstellungscode verwenden'
  useApp: 'Stattdessen die Authentifizierungs-App verwenden'

action:
  verify: 'Verifizieren'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Validation en deux étapes'

description: "Pour continuer, ouvrez votre application d'authentification et saisissez le code à 6 chiffres affiché."

recovery:
  description: 'Saisissez l’un de vos codes de récupération pour vous connecter.'
  label: 'Code de récupération'
  useCode: 'Utiliser plutôt un code de récupération'
  useApp: "Utiliser plutôt votre application d'authentification"

action:
  verify: 'Vérifier'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Weryfikacja dwuetapowa'

description: 'Aby kontynuować, otwórz swoją aplikację uwierzytelniającą i wprowadź wyświetlony 6-cyfrowy kod.'

recovery:
  description: 'Wprowadź jeden ze swoich kodów odzyskiwania, aby się zalogować.'
  label: 'Kod odzyskiwania'
  useCode: 'Użyj zamiast tego kodu odzyskiwania'
  useApp: 'Użyj zamiast tego aplikacji uwierzytelniającej'

action:
  verify: 'Zweryfikuj'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Dvoufázové ověření'

description: 'Chcete-li pokračovat, otevřete svou autentizační aplikaci a zadejte zobrazený 6místný kód.'

recovery:
  description: 'Zadejte jeden ze svých kódů pro obnovení a přihlaste se.'
  label: 'Kód pro obnovení'
  useCode: 'Použít místo toho kód pro obnovení'
  useApp: 'Použít místo toho autentizační aplikaci'

action:
  verify: 'Ověřit'
</i18n>
