<template>
  <auth-panel
    v-if="currentUser"
    :title="t('authenticated.title')"
    data-test="already-logged-in"
  >
    <template #description>
      <i18n-t
        keypath="authenticated.message"
        tag="span"
      >
        <template #name>
          <span class="text-weight-bold text-on-surface">
            {{ currentUser.name }}
          </span>
        </template>
        <template #email>
          <span class="text-weight-bold text-on-surface">
            {{ currentUser.email }}
          </span>
        </template>
      </i18n-t>
    </template>

    <template #actions>
      <m-btn
        :label="t('action.continue')"
        :loading="continuing"
        :disable="loggingOut"
        color="primary"
        size="lg"
        data-test="continue"
        rounded
        unelevated
        @click="continueToOrigin"
      />
      <m-btn
        :label="t('action.logout')"
        :loading="loggingOut"
        :disable="continuing"
        color="primary"
        size="lg"
        data-test="logout"
        rounded
        outline
        @click="logout"
      />
    </template>
  </auth-panel>

  <auth-panel
    v-else
    :title="t('title')"
    :error
    data-test="login-form"
    @submit="login"
  >
    <template #description>
      {{ t('no_account') }}
      <router-link
        :to="{ name: 'register', query: route.query }"
        class="auth-link"
      >
        {{ t('action.register') }}
      </router-link>
    </template>

    <q-input
      v-model="email"
      :label="t('fields.email.label')"
      type="email"
      autocomplete="username webauthn"
      :disable="loading"
      :rules="[(val: string) => !!val || t('fields.email.rules.required')]"
      hide-bottom-space
      data-test="email"
      outlined
      rounded
    >
      <template #prepend>
        <q-icon name="mail_outline" />
      </template>
    </q-input>

    <div class="column">
      <password-input
        v-model="password"
        :label="t('fields.password.label')"
        :disable="loading"
        data-test="password"
      />
      <router-link
        :to="{ name: 'forgot-password' }"
        class="auth-link self-end q-pt-sm q-px-sm"
        data-test="forgot-password"
      >
        {{ t('action.forgot_password') }}
      </router-link>
    </div>

    <q-checkbox
      v-model="remember"
      :label="t('fields.remember')"
      :disable="loading"
      class="self-start q-ml-sm"
      data-test="remember"
    />

    <template #actions>
      <m-btn
        :label="t('action.login')"
        type="submit"
        :loading
        color="primary"
        size="lg"
        data-test="submit"
        rounded
        unelevated
      />

      <template v-if="passkeysSupported">
        <div
          class="auth-divider row items-center no-wrap text-on-surface-variant"
        >
          {{ t('or') }}
        </div>
        <m-btn
          :label="t('action.passkey')"
          :disable="loading"
          icon="key"
          size="lg"
          data-test="passkey-login"
          rounded
          tonal
          @click="loginWithPasskey"
        />
      </template>
    </template>
  </auth-panel>
</template>

<script lang="ts" setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  passkeyAutofillSupported,
  passkeysSupported as browserSupportsPasskeys,
  WebAuthnAbortService,
} from '@/lib/passkey';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/stores/auth-store';
import { useProfileStore } from '@/stores/profile-store';
import { storeToRefs } from 'pinia';
import { useRoute } from 'vue-router';
import AuthPanel from '@/components/auth/AuthPanel.vue';
import PasswordInput from '@/components/auth/PasswordInput.vue';

const { t } = useI18n();
const route = useRoute();

const email = ref<string>('');
const password = ref<string>('');
const remember = ref<boolean>(true);

const authStore = useAuthStore();
const { isLoading: loading } = storeToRefs(authStore);

const error = computed(() => {
  return authStore.error;
});

const profileStore = useProfileStore();
const continuing = ref(false);
const loggingOut = ref(false);
// Set while this form logs in, so the panel doesn't flash before navigating away
const submitting = ref(false);

const currentUser = computed(() =>
  !submitting.value && authStore.status === 'authenticated'
    ? profileStore.user
    : undefined,
);

async function continueToOrigin() {
  continuing.value = true;
  try {
    await authStore.continueToOrigin();
  } finally {
    continuing.value = false;
  }
}

async function logout() {
  loggingOut.value = true;
  try {
    // Stay here, keeping the origin, so another account can log in
    await authStore.logout({ name: 'login', query: route.query });
  } finally {
    loggingOut.value = false;
  }
}

onMounted(async () => {
  // Suppress any previous errors
  authStore.reset();

  const queryToken = route.query.token;
  const queryEmail = route.query.email;

  // Set email field
  if (typeof queryEmail === 'string') {
    email.value = queryEmail;
  }

  // Verify email
  if (typeof queryToken === 'string') {
    await authStore.verifyEmail(queryToken);
    return;
  }

  // Offer passkeys in the email field's autofill; waits until one is picked
  if (await passkeyAutofillSupported()) {
    void authStore.loginWithPasskey(remember.value, true);
  }
});

onBeforeUnmount(() => {
  WebAuthnAbortService.cancelCeremony();
});

const passkeysSupported = browserSupportsPasskeys();

function loginWithPasskey() {
  void withSubmitting(() => authStore.loginWithPasskey(remember.value));
}

async function withSubmitting(fn: () => Promise<void>) {
  submitting.value = true;
  try {
    await fn();
  } finally {
    if (authStore.status !== 'authenticated') {
      submitting.value = false;
    }
  }
}

function login() {
  void withSubmitting(() =>
    authStore.login(email.value, password.value, remember.value),
  );
}
</script>

<i18n lang="yaml" locale="en">
title: 'Log in'
no_account: 'No account yet?'
or: 'or'

authenticated:
  title: 'Already logged in'
  message: 'You are logged in as {name} ({email}).'

fields:
  email:
    label: 'Email'
    rules:
      required: 'You must provide a valid email'
  password:
    label: 'Password'
    rules:
      required: 'You must provide a valid password'
  remember: 'Stay logged in'

action:
  passkey: 'Sign in with a passkey'
  login: 'Login'
  register: 'Create one'
  forgot_password: 'Forgot password?'
  continue: 'Continue'
  logout: 'Log out'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Anmelden'
no_account: 'Noch kein Konto?'
or: 'oder'

authenticated:
  title: 'Bereits angemeldet'
  message: 'Du bist als {name} ({email}) angemeldet.'

fields:
  email:
    label: 'E-Mail'
    rules:
      required: 'Du musst eine gültige E-Mail-Adresse angeben'
  password:
    label: 'Passwort'
    rules:
      required: 'Du musst ein gültiges Passwort angeben'
  remember: 'Angemeldet bleiben'

action:
  passkey: 'Mit Passkey anmelden'
  login: 'Anmelden'
  register: 'Jetzt registrieren'
  forgot_password: 'Passwort vergessen?'
  continue: 'Weiter'
  logout: 'Abmelden'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Connexion'
no_account: 'Pas encore de compte ?'
or: 'ou'

authenticated:
  title: 'Déjà connecté'
  message: 'Vous êtes connecté en tant que {name} ({email}).'

fields:
  email:
    label: 'E-mail'
    rules:
      required: 'Vous devez fournir une adresse e-mail valide'
  password:
    label: 'Mot de passe'
    rules:
      required: 'Vous devez fournir un mot de passe valide'
  remember: 'Rester connecté'

action:
  passkey: 'Se connecter avec une clé d’accès'
  login: 'Connexion'
  register: 'Créer un compte'
  forgot_password: 'Mot de passe oublié ?'
  continue: 'Continuer'
  logout: 'Se déconnecter'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Zaloguj się'
no_account: 'Nie masz jeszcze konta?'
or: 'lub'

authenticated:
  title: 'Już zalogowano'
  message: 'Jesteś zalogowany jako {name} ({email}).'

fields:
  email:
    label: 'E-mail'
    rules:
      required: 'Musisz podać prawidłowy adres e-mail'
  password:
    label: 'Hasło'
    rules:
      required: 'Musisz podać prawidłowe hasło'
  remember: 'Pozostań zalogowany'

action:
  passkey: 'Zaloguj się kluczem dostępu'
  login: 'Zaloguj się'
  register: 'Załóż konto'
  forgot_password: 'Zapomniałeś hasła?'
  continue: 'Kontynuuj'
  logout: 'Wyloguj się'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Přihlásit se'
no_account: 'Ještě nemáte účet?'
or: 'nebo'

authenticated:
  title: 'Již přihlášen'
  message: 'Jste přihlášen jako {name} ({email}).'

fields:
  email:
    label: 'E-mail'
    rules:
      required: 'Musíte zadat platnou e-mailovou adresu'
  password:
    label: 'Heslo'
    rules:
      required: 'Musíte zadat platné heslo'
  remember: 'Zůstat přihlášen'

action:
  passkey: 'Přihlásit se přístupovým klíčem'
  login: 'Přihlásit se'
  register: 'Vytvořit účet'
  forgot_password: 'Zapomněli jste heslo?'
  continue: 'Pokračovat'
  logout: 'Odhlásit se'
</i18n>
