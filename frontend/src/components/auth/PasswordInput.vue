<template>
  <div class="column">
    <q-input
      v-bind="$attrs"
      v-model="password"
      :type="visible ? 'text' : 'password'"
      :label
      :autocomplete="policy ? 'new-password' : 'current-password'"
      :maxlength="policy ? PASSWORD_MAX_LENGTH : undefined"
      :rules
      hide-bottom-space
      outlined
      rounded
    >
      <template #prepend>
        <q-icon name="lock" />
      </template>
      <template #append>
        <q-btn
          :icon="visible ? 'visibility_off' : 'visibility'"
          :aria-label="t(visible ? 'hide' : 'show')"
          :aria-pressed="visible"
          data-test="password-visibility"
          flat
          round
          dense
          @click="visible = !visible"
        />
      </template>
    </q-input>

    <ul
      v-if="policy"
      class="password-checks row q-px-md q-mt-sm"
      :aria-label="t('requirements')"
    >
      <li
        v-for="check in checks"
        :key="check.key"
        class="row items-center no-wrap"
        :class="check.met ? 'text-positive' : 'text-on-surface-variant'"
      >
        <q-icon
          :name="check.met ? 'check' : 'radio_button_unchecked'"
          size="16px"
          class="q-mr-xs"
        />
        {{ check.label }}
      </li>
    </ul>
  </div>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  isPasswordFromContext,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '@inscriva/common/domain/password';
import { appName } from '@/utils/appName';

defineOptions({ inheritAttrs: false });

const {
  label,
  policy = false,
  name,
  email,
} = defineProps<{
  label: string;
  /** A new password: checks the policy and lists its requirements. */
  policy?: boolean;
  /** The account's name and email, which a new password must not contain. */
  name?: string | undefined;
  email?: string | undefined;
}>();

const password = defineModel<string>({ required: true });

const { t } = useI18n();
const visible = ref(false);

const longEnough = computed(() => password.value.length >= PASSWORD_MIN_LENGTH);
const fromContext = computed(() =>
  isPasswordFromContext(password.value, { name, email, appName: appName() }),
);

const checks = computed(() => [
  {
    key: 'length',
    label: t('check.length', { min: PASSWORD_MIN_LENGTH }),
    met: longEnough.value,
  },
  {
    key: 'context',
    label: t('check.context'),
    met: password.value.length > 0 && !fromContext.value,
  },
]);

const rules = computed(() =>
  policy
    ? [
        () =>
          longEnough.value || t('check.length', { min: PASSWORD_MIN_LENGTH }),
        () => !fromContext.value || t('check.context'),
      ]
    : [(val?: string) => !!val || t('required')],
);
</script>

<style scoped>
.password-checks {
  list-style: none;
  margin-bottom: 0;
  padding-top: 0;
  padding-bottom: 0;
  gap: 4px 16px;
  font-size: 0.8125rem;
  font-weight: 600;
}
</style>

<i18n lang="yaml" locale="en">
show: 'Show password'
hide: 'Hide password'
required: 'Enter your password'
requirements: 'Password requirements'
check:
  length: 'At least {min} characters'
  context: 'Not your name or email'
</i18n>

<i18n lang="yaml" locale="de">
show: 'Passwort anzeigen'
hide: 'Passwort verbergen'
required: 'Gib dein Passwort ein'
requirements: 'Anforderungen an das Passwort'
check:
  length: 'Mindestens {min} Zeichen'
  context: 'Nicht dein Name oder deine E-Mail'
</i18n>

<i18n lang="yaml" locale="fr">
show: 'Afficher le mot de passe'
hide: 'Masquer le mot de passe'
required: 'Saisissez votre mot de passe'
requirements: 'Exigences du mot de passe'
check:
  length: 'Au moins {min} caractères'
  context: 'Ni votre nom ni votre e-mail'
</i18n>

<i18n lang="yaml" locale="pl">
show: 'Pokaż hasło'
hide: 'Ukryj hasło'
required: 'Wpisz swoje hasło'
requirements: 'Wymagania dotyczące hasła'
check:
  length: 'Co najmniej {min} znaków'
  context: 'Nie twoje imię ani e-mail'
</i18n>

<i18n lang="yaml" locale="cs">
show: 'Zobrazit heslo'
hide: 'Skrýt heslo'
required: 'Zadejte své heslo'
requirements: 'Požadavky na heslo'
check:
  length: 'Alespoň {min} znaků'
  context: 'Ne vaše jméno ani e-mail'
</i18n>
