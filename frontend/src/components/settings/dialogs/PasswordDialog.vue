<template>
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title')"
      :subtitle="t('subtitle')"
      icon="password"
      :width="480"
      @submit="onDialogOK(password)"
      @cancel="onDialogCancel"
    >
      <password-input
        v-model="password"
        :label="t('label')"
        :name
        :email
        policy
        autofocus
        data-test="profile-password"
      />

      <template #actions>
        <m-btn
          :label="t('action.cancel')"
          color="primary"
          text
          @click="onDialogCancel"
        />
        <m-btn
          :label="t('action.save')"
          type="submit"
          color="primary"
          data-test="profile-password-save"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import PasswordInput from '@/components/auth/PasswordInput.vue';

const { name, email } = defineProps<{
  /** The account's, which the new password must not contain */
  name?: string | undefined;
  email?: string | undefined;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();
const { t } = useI18n();

const password = ref('');
</script>

<i18n lang="yaml" locale="en">
title: 'Change password'
subtitle: 'Choose a password you do not use anywhere else.'
label: 'New password'
action:
  cancel: 'Cancel'
  save: 'Change password'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Passwort ändern'
subtitle: 'Wähle ein Passwort, das du nirgendwo sonst verwendest.'
label: 'Neues Passwort'
action:
  cancel: 'Abbrechen'
  save: 'Passwort ändern'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Changer le mot de passe'
subtitle: 'Choisissez un mot de passe que vous n’utilisez nulle part ailleurs.'
label: 'Nouveau mot de passe'
action:
  cancel: 'Annuler'
  save: 'Changer le mot de passe'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Zmień hasło'
subtitle: 'Wybierz hasło, którego nie używasz nigdzie indziej.'
label: 'Nowe hasło'
action:
  cancel: 'Anuluj'
  save: 'Zmień hasło'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Změnit heslo'
subtitle: 'Zvolte heslo, které nepoužíváte nikde jinde.'
label: 'Nové heslo'
action:
  cancel: 'Zrušit'
  save: 'Změnit heslo'
</i18n>
