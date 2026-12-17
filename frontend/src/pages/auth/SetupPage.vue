<template>
  <q-page
    v-if="state === 'checking'"
    class="flex flex-center"
    :style-fn="() => ({})"
  >
    <q-spinner
      color="primary"
      size="48px"
    />
  </q-page>

  <auth-panel
    v-else-if="state === 'completed'"
    icon="check_circle"
    :title="t('completed.title')"
    :description="t('completed.message')"
  >
    <template #actions>
      <m-btn
        :label="t('action.login')"
        :to="{ name: 'login' }"
        color="primary"
        size="lg"
        data-test="login"
        rounded
        unelevated
      />
    </template>
  </auth-panel>

  <user-registration-form
    v-else
    icon="admin_panel_settings"
    :title="t('title')"
    :subtitle="t('subtitle')"
    :submit-label="t('action.create')"
    :loading="loading"
    :error="error"
    @submit="onSubmit"
  >
    <template #before-submit>
      <q-input
        v-model="token"
        :label="t('field.token.label')"
        :hint="t('field.token.hint')"
        :rules="[(val?: string) => !!val || t('field.token.rule.required')]"
        autocomplete="off"
        data-test="setup-token"
        outlined
        rounded
      >
        <template #prepend>
          <q-icon name="vpn_key" />
        </template>
      </q-input>
    </template>
  </user-registration-form>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AuthPanel from '@/components/auth/AuthPanel.vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth-store';
import { storeToRefs } from 'pinia';
import { isSetupRequired } from '@/services/SetupService';
import UserRegistrationForm, {
  type RegistrationCredentials,
} from '../../components/auth/UserRegistrationForm.vue';

const { t } = useI18n();

const route = useRoute();
const router = useRouter();

const authStore = useAuthStore();
const { isLoading: loading, error } = storeToRefs(authStore);

// 'checking' while we probe status, 'open' to show the form, 'completed' once
// an admin already exists (this page is then a dead end → offer login).
const state = ref<'checking' | 'open' | 'completed'>('checking');

// The server logs a link carrying the token; keep it out of the history.
const token = ref(
  typeof route.query.token === 'string' ? route.query.token : '',
);
if (route.query.token !== undefined) {
  void router.replace({ query: { ...route.query, token: undefined } });
}

// Suppress any previous errors
authStore.reset();

void checkSetup();

async function checkSetup() {
  state.value = (await isSetupRequired()) ? 'open' : 'completed';
}

async function onSubmit(credentials: RegistrationCredentials) {
  const outcome = await authStore.setup(
    token.value,
    credentials.name,
    credentials.email,
    credentials.password,
  );

  // An admin was created between page load and submit — switch to the
  // completed state so the user can simply log in.
  if (outcome === 'closed') {
    state.value = 'completed';
  }
}
</script>

<i18n lang="yaml" locale="en">
title: 'Welcome'
subtitle: 'Create the administrator account to finish setting up this instance.'
completed:
  title: 'Setup complete'
  message: 'This instance already has an administrator. Sign in to continue.'
action:
  create: 'Create administrator'
  login: 'Go to login'
field:
  token:
    label: 'Setup token'
    hint: 'Shown in the server log on startup'
    rule:
      required: 'Enter the setup token'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Willkommen'
subtitle: 'Erstelle das Administratorkonto, um die Einrichtung abzuschließen.'
completed:
  title: 'Einrichtung abgeschlossen'
  message: 'Diese Instanz hat bereits einen Administrator. Melde dich an, um fortzufahren.'
action:
  create: 'Administrator erstellen'
  login: 'Zur Anmeldung'
field:
  token:
    label: 'Einrichtungstoken'
    hint: 'Steht beim Start im Serverprotokoll'
    rule:
      required: 'Gib das Einrichtungstoken ein'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Bienvenue'
subtitle: 'Créez le compte administrateur pour terminer la configuration de cette instance.'
completed:
  title: 'Configuration terminée'
  message: 'Cette instance possède déjà un administrateur. Connectez-vous pour continuer.'
action:
  create: "Créer l'administrateur"
  login: 'Aller à la connexion'
field:
  token:
    label: 'Jeton de configuration'
    hint: 'Affiché dans le journal du serveur au démarrage'
    rule:
      required: 'Saisissez le jeton de configuration'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Witamy'
subtitle: 'Utwórz konto administratora, aby zakończyć konfigurację tej instancji.'
completed:
  title: 'Konfiguracja zakończona'
  message: 'Ta instancja ma już administratora. Zaloguj się, aby kontynuować.'
action:
  create: 'Utwórz administratora'
  login: 'Przejdź do logowania'
field:
  token:
    label: 'Token konfiguracji'
    hint: 'Wyświetlany w logu serwera podczas uruchamiania'
    rule:
      required: 'Wprowadź token konfiguracji'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Vítejte'
subtitle: 'Vytvořte účet administrátora a dokončete nastavení této instance.'
completed:
  title: 'Nastavení dokončeno'
  message: 'Tato instance již má administrátora. Pro pokračování se přihlaste.'
action:
  create: 'Vytvořit administrátora'
  login: 'Přejít na přihlášení'
field:
  token:
    label: 'Instalační token'
    hint: 'Zobrazí se v protokolu serveru při spuštění'
    rule:
      required: 'Zadejte instalační token'
</i18n>
