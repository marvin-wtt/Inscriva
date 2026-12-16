<template>
  <auth-panel
    :icon
    :title
    :description="subtitle"
    :error
    data-test="registration-form"
    @submit="onSubmit"
  >
    <template
      v-if="$slots.description"
      #description
    >
      <slot name="description" />
    </template>

    <q-input
      v-model="name"
      :label="t('field.name.label')"
      autocomplete="name"
      :rules="[(val?: string) => !!val || t('field.name.rule.required')]"
      hide-bottom-space
      data-test="name"
      outlined
      rounded
    >
      <template #prepend>
        <q-icon name="person_outline" />
      </template>
    </q-input>

    <q-input
      v-model="email"
      :label="t('field.email.label')"
      type="email"
      autocomplete="email"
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

    <password-input
      v-model="password"
      :label="t('field.password.label')"
      :name
      :email
      policy
      data-test="password"
    />

    <slot name="before-submit" />

    <template #actions>
      <m-btn
        :label="submitLabel"
        type="submit"
        color="primary"
        size="lg"
        :loading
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
import AuthPanel from '@/components/auth/AuthPanel.vue';
import PasswordInput from '@/components/auth/PasswordInput.vue';

export interface RegistrationCredentials {
  name: string;
  email: string;
  password: string;
}

const {
  icon,
  title,
  submitLabel,
  subtitle,
  loading = false,
  error = null,
} = defineProps<{
  icon?: string;
  title: string;
  submitLabel: string;
  subtitle?: string;
  loading?: boolean;
  error?: string | null;
}>();

const emit = defineEmits<{
  submit: [credentials: RegistrationCredentials];
}>();

const { t } = useI18n();

const name = ref<string>('');
const email = ref<string>('');
const password = ref<string>('');

function onSubmit() {
  emit('submit', {
    name: name.value,
    email: email.value,
    password: password.value,
  });
}
</script>

<i18n lang="yaml" locale="en">
field:
  name:
    label: 'First and last name'
    rule:
      required: 'You must provide a name'
  email:
    label: 'Email'
    rule:
      required: 'You must provide a valid email'
  password:
    label: 'Password'
</i18n>

<i18n lang="yaml" locale="de">
field:
  name:
    label: 'Vor- und Nachname'
    rule:
      required: 'Du musst einen Namen angeben'
  email:
    label: 'E-Mail'
    rule:
      required: 'Du musst eine gültige E-Mail-Adresse angeben'
  password:
    label: 'Passwort'
</i18n>

<i18n lang="yaml" locale="fr">
field:
  name:
    label: 'Nom et prénom'
    rule:
      required: 'Vous devez fournir un nom'
  email:
    label: 'E-mail'
    rule:
      required: 'Vous devez fournir une adresse e-mail valide'
  password:
    label: 'Mot de passe'
</i18n>

<i18n lang="yaml" locale="pl">
field:
  name:
    label: 'Imię i nazwisko'
    rule:
      required: 'Musisz podać imię i nazwisko'
  email:
    label: 'E-mail'
    rule:
      required: 'Musisz podać prawidłowy adres e-mail'
  password:
    label: 'Hasło'
</i18n>

<i18n lang="yaml" locale="cs">
field:
  name:
    label: 'Jméno a příjmení'
    rule:
      required: 'Musíte zadat jméno a příjmení'
  email:
    label: 'E-mail'
    rule:
      required: 'Musíte zadat platnou e-mailovou adresu'
  password:
    label: 'Heslo'
</i18n>
