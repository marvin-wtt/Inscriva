<template>
  <q-form @submit="onSave">
    <div class="row">
      <div class="col-12 col-md-6">
        <password-input
          v-model="data.password"
          :label="t('field.password.label')"
          :name
          :email
          policy
        />
      </div>
    </div>

    <div class="row items-center q-gutter-x-sm q-mt-md">
      <m-btn
        :label="t('action.save')"
        type="submit"
        color="primary"
      />
    </div>
  </q-form>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import type { ProfileUpdateData } from '@inscriva/common/entities';
import { ref } from 'vue';
import PasswordInput from '@/components/auth/PasswordInput.vue';

const { name, email } = defineProps<{
  /** The account's, which the new password must not contain */
  name?: string | undefined;
  email?: string | undefined;
}>();

const { t } = useI18n();

const emit = defineEmits<{
  (e: 'save', data: ProfileUpdateData): void;
}>();

const data = ref({
  password: '',
});

function onSave() {
  emit('save', data.value);
}
</script>

<i18n lang="yaml" locale="en">
field:
  password:
    label: 'New Password'

action:
  save: 'Update password'
</i18n>

<i18n lang="yaml" locale="de">
field:
  password:
    label: 'Neues Passwort'

action:
  save: 'Passwort aktualisieren'
</i18n>

<i18n lang="yaml" locale="fr">
field:
  password:
    label: 'Nouveau mot de passe'

action:
  save: 'Mettre à jour le mot de passe'
</i18n>

<i18n lang="yaml" locale="pl">
field:
  password:
    label: 'Nowe hasło'

action:
  save: 'Zaktualizuj hasło'
</i18n>

<i18n lang="yaml" locale="cs">
field:
  password:
    label: 'Nové heslo'

action:
  save: 'Aktualizovat heslo'
</i18n>
