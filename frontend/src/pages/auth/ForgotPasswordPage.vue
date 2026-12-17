<template>
  <auth-panel
    v-if="sentTo"
    icon="mark_email_unread"
    :title="t('sent.title')"
    :back="{ name: 'login' }"
    data-test="forgot-password-sent"
  >
    <template #description>
      <i18n-t
        keypath="sent.description"
        tag="span"
      >
        <template #email>
          <span class="text-weight-bold text-on-surface">{{ sentTo }}</span>
        </template>
      </i18n-t>
    </template>

    <template #actions>
      <m-btn
        :label="t('sent.login')"
        :to="{ name: 'login', query: { email: sentTo } }"
        color="primary"
        size="lg"
        rounded
        unelevated
      />
      <m-btn
        :label="t('sent.retry')"
        color="primary"
        size="lg"
        data-test="forgot-password-retry"
        rounded
        flat
        @click="sentTo = undefined"
      />
    </template>
  </auth-panel>

  <auth-panel
    v-else
    :title="t('title')"
    :description="t('description')"
    :back="{ name: 'login' }"
    data-test="forgot-password-form"
    @submit="resetPassword"
  >
    <q-input
      v-model="email"
      :label="t('field.email.label')"
      type="email"
      autocomplete="email"
      :disable="sending"
      :rules="[(val?: string) => !!val || t('field.email.rule.required')]"
      hide-bottom-space
      data-test="email"
      outlined
      rounded
    >
      <template #prepend>
        <q-icon name="mail_outline" />
      </template>
    </q-input>

    <captcha-widget action="forgot-password" />

    <template #actions>
      <m-btn
        :label="t('action.send')"
        type="submit"
        :loading="sending"
        color="primary"
        size="lg"
        data-test="submit"
        rounded
        unelevated
      />
    </template>
  </auth-panel>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useAuthStore } from '@/stores/auth-store';
import AuthPanel from '@/components/auth/AuthPanel.vue';
import CaptchaWidget from '@/components/common/CaptchaWidget.vue';

const { t } = useI18n();
const route = useRoute();

const authStore = useAuthStore();

const email = ref<string>(
  typeof route.query.email === 'string' ? route.query.email : '',
);
// The address the link went to; the page shows it instead of the form
const sentTo = ref<string>();

// Suppress any previous errors
authStore.reset();

// The request can wait on a bot check, which the store's loading state misses
const sending = ref<boolean>(false);

async function resetPassword() {
  sending.value = true;
  try {
    await authStore.forgotPassword(email.value);
    sentTo.value = email.value;
  } catch {
    // Already reported by the store
  } finally {
    sending.value = false;
  }
}
</script>

<i18n lang="yaml" locale="en">
title: 'Reset your password'
description: 'Enter the email address of your account. We’ll send you a link to choose a new password.'
field:
  email:
    label: 'Email'
    rule:
      required: 'You must provide a valid email'
action:
  send: 'Send reset link'
sent:
  title: 'Check your inbox'
  description: 'If an account exists for {email}, we’ve sent it a link to choose a new password. Check your spam folder too.'
  login: 'Back to log in'
  retry: 'Use a different email'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Passwort zurücksetzen'
description: 'Gib die E-Mail-Adresse deines Kontos ein. Wir senden dir einen Link, mit dem du ein neues Passwort wählst.'
field:
  email:
    label: 'E-Mail'
    rule:
      required: 'Du musst eine gültige E-Mail-Adresse angeben'
action:
  send: 'Link senden'
sent:
  title: 'Schau in dein Postfach'
  description: 'Falls es ein Konto für {email} gibt, haben wir dir einen Link für ein neues Passwort geschickt. Schau auch im Spam-Ordner nach.'
  login: 'Zurück zur Anmeldung'
  retry: 'Andere E-Mail-Adresse verwenden'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Réinitialiser votre mot de passe'
description: 'Entrez l’adresse e-mail de votre compte. Nous vous enverrons un lien pour choisir un nouveau mot de passe.'
field:
  email:
    label: 'E-mail'
    rule:
      required: 'Vous devez fournir une adresse e-mail valide'
action:
  send: 'Envoyer le lien'
sent:
  title: 'Consultez votre boîte de réception'
  description: 'Si un compte existe pour {email}, nous lui avons envoyé un lien pour choisir un nouveau mot de passe. Vérifiez aussi vos spams.'
  login: 'Retour à la connexion'
  retry: 'Utiliser une autre adresse e-mail'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Zresetuj hasło'
description: 'Wpisz adres e-mail swojego konta. Wyślemy Ci link do ustawienia nowego hasła.'
field:
  email:
    label: 'E-mail'
    rule:
      required: 'Musisz podać prawidłowy adres e-mail'
action:
  send: 'Wyślij link'
sent:
  title: 'Sprawdź skrzynkę odbiorczą'
  description: 'Jeśli istnieje konto dla {email}, wysłaliśmy na nie link do ustawienia nowego hasła. Sprawdź też folder spam.'
  login: 'Wróć do logowania'
  retry: 'Użyj innego adresu e-mail'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Obnovte své heslo'
description: 'Zadejte e-mail svého účtu. Pošleme vám odkaz pro nastavení nového hesla.'
field:
  email:
    label: 'E-mail'
    rule:
      required: 'Musíte zadat platnou e-mailovou adresu'
action:
  send: 'Odeslat odkaz'
sent:
  title: 'Zkontrolujte svou schránku'
  description: 'Pokud existuje účet pro {email}, poslali jsme na něj odkaz pro nastavení nového hesla. Zkontrolujte i složku se spamem.'
  login: 'Zpět na přihlášení'
  retry: 'Použít jiný e-mail'
</i18n>
