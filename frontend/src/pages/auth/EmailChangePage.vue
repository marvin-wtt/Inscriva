<template>
  <auth-panel
    icon="mark_email_read"
    :title="t('title')"
    :error="form.error.value ? t('invalid') : null"
  >
    <template #description>
      <span data-test="email-change-message">
        <q-spinner
          v-if="form.isLoading.value"
          color="primary"
          size="32px"
        />
        <template v-else-if="done">{{ t('done') }}</template>
        <template v-else-if="!form.error.value">
          {{ t('description') }}
        </template>
      </span>
    </template>

    <template #actions>
      <m-btn
        :label="t('login')"
        :to="{ name: 'login' }"
        color="primary"
        size="lg"
        rounded
        outline
      />
    </template>
  </auth-panel>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AuthPanel from '@/components/auth/AuthPanel.vue';
import { useRoute } from 'vue-router';
import { useAPIService } from '@/services/APIService';
import { useFormSubmission } from '@/composables/formSubmission';

const { t } = useI18n();
const route = useRoute();
const api = useAPIService();
const form = useFormSubmission();

const token =
  typeof route.query.token === 'string' ? route.query.token : undefined;
const done = ref(false);

void form.submit(async () => {
  if (!token) {
    throw new Error('Missing token');
  }

  await api.confirmEmailChange(token);
  done.value = true;
});
</script>

<i18n lang="yaml" locale="en">
title: 'Confirm your new email address'
description: 'Confirming your new email address…'
done: 'Your account now uses this email address. Other devices were signed out.'
invalid: 'This link is invalid or has expired.'
login: 'Go to sign-in'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Bestätige deine neue E-Mail-Adresse'
description: 'Deine neue E-Mail-Adresse wird bestätigt …'
done: 'Dein Konto nutzt jetzt diese E-Mail-Adresse. Andere Geräte wurden abgemeldet.'
invalid: 'Dieser Link ist ungültig oder abgelaufen.'
login: 'Zur Anmeldung'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Confirme ta nouvelle adresse e-mail'
description: 'Confirmation de ta nouvelle adresse e-mail…'
done: 'Ton compte utilise maintenant cette adresse e-mail. Les autres appareils ont été déconnectés.'
invalid: 'Ce lien est invalide ou a expiré.'
login: 'Aller à la connexion'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Potwierdź nowy adres e-mail'
description: 'Potwierdzanie nowego adresu e-mail…'
done: 'Twoje konto używa teraz tego adresu e-mail. Inne urządzenia zostały wylogowane.'
invalid: 'Ten link jest nieprawidłowy lub wygasł.'
login: 'Przejdź do logowania'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Potvrď svou novou e-mailovou adresu'
description: 'Potvrzování nové e-mailové adresy…'
done: 'Tvůj účet teď používá tuto e-mailovou adresu. Ostatní zařízení byla odhlášena.'
invalid: 'Tento odkaz je neplatný nebo vypršel.'
login: 'Přejít na přihlášení'
</i18n>
