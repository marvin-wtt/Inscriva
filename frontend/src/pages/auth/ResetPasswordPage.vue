<template>
  <auth-panel
    icon="key"
    :title="t('title')"
    :description="t('description')"
    :back="{ name: 'login' }"
    :error
    data-test="reset-password-form"
    @submit="resetPassword"
  >
    <password-input
      v-model="password"
      :label="t('field.password.label')"
      :email
      :disable="loading"
      policy
      data-test="password"
    />

    <template #actions>
      <m-btn
        :label="t('action.save')"
        type="submit"
        :loading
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
import { storeToRefs } from 'pinia';
import AuthPanel from '@/components/auth/AuthPanel.vue';
import PasswordInput from '@/components/auth/PasswordInput.vue';

const { t } = useI18n();
const route = useRoute();

const authStore = useAuthStore();
const { isLoading: loading, error } = storeToRefs(authStore);

const email =
  typeof route.query.email === 'string' ? route.query.email : undefined;
const password = ref<string>('');

// Suppress any previous errors
authStore.reset();

function resetPassword() {
  void authStore.resetPassword(password.value);
}
</script>

<i18n lang="yaml" locale="en">
title: 'Choose a new password'
description: 'Pick one you don’t use for other sites.'
field:
  password:
    label: 'New password'
action:
  save: 'Save password'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Neues Passwort wählen'
description: 'Nimm eines, das du nirgendwo sonst verwendest.'
field:
  password:
    label: 'Neues Passwort'
action:
  save: 'Passwort speichern'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Choisir un nouveau mot de passe'
description: 'Choisissez-en un que vous n’utilisez sur aucun autre site.'
field:
  password:
    label: 'Nouveau mot de passe'
action:
  save: 'Enregistrer le mot de passe'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Ustaw nowe hasło'
description: 'Wybierz hasło, którego nie używasz na innych stronach.'
field:
  password:
    label: 'Nowe hasło'
action:
  save: 'Zapisz hasło'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Zvolte nové heslo'
description: 'Vyberte heslo, které nepoužíváte na jiných stránkách.'
field:
  password:
    label: 'Nové heslo'
action:
  save: 'Uložit heslo'
</i18n>
