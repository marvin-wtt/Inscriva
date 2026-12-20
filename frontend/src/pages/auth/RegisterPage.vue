<template>
  <!-- Paused: say so up front instead of a form the server would refuse. -->
  <auth-panel
    v-if="featurePauseStore.isPaused('signup')"
    :title="t('title')"
  >
    <template #description>
      {{ t('has_account') }}
      <router-link
        :to="{ name: 'login', query: route.query }"
        class="auth-link"
      >
        {{ t('action.login') }}
      </router-link>
    </template>
    <feature-paused-notice feature="signup" />
  </auth-panel>
  <user-registration-form
    v-else
    :title="t('title')"
    :submit-label="t('action.register')"
    :loading="loading"
    :error="error"
    @submit="onSubmit"
  >
    <template #description>
      {{ t('has_account') }}
      <router-link
        :to="{ name: 'login', query: route.query }"
        class="auth-link"
      >
        {{ t('action.login') }}
      </router-link>
    </template>
    <template #before-submit>
      <captcha-widget action="signup" />
    </template>
  </user-registration-form>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/stores/auth-store';
import { storeToRefs } from 'pinia';
import { useRoute } from 'vue-router';
import UserRegistrationForm, {
  type RegistrationCredentials,
} from '../../components/auth/UserRegistrationForm.vue';
import CaptchaWidget from '@/components/common/CaptchaWidget.vue';
import AuthPanel from '@/components/auth/AuthPanel.vue';
import FeaturePausedNotice from '@/components/common/FeaturePausedNotice.vue';
import { useFeaturePauseStore } from '@/stores/feature-pause-store';

const { t } = useI18n();
const route = useRoute();

const authStore = useAuthStore();
const featurePauseStore = useFeaturePauseStore();
const { isLoading: loading, error } = storeToRefs(authStore);

// Suppress any previous errors
authStore.reset();

function onSubmit(credentials: RegistrationCredentials) {
  void authStore.register(
    credentials.name,
    credentials.email,
    credentials.password,
  );
}
</script>

<i18n lang="yaml" locale="en">
title: 'Create your account'
has_account: 'Already have an account?'
action:
  login: 'Log in'
  register: 'Create account'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Konto erstellen'
has_account: 'Du hast schon ein Konto?'
action:
  login: 'Anmelden'
  register: 'Konto erstellen'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Créer votre compte'
has_account: 'Vous avez déjà un compte ?'
action:
  login: 'Connexion'
  register: 'Créer le compte'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Załóż konto'
has_account: 'Masz już konto?'
action:
  login: 'Zaloguj się'
  register: 'Załóż konto'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Vytvořte si účet'
has_account: 'Už máte účet?'
action:
  login: 'Přihlásit se'
  register: 'Vytvořit účet'
</i18n>
