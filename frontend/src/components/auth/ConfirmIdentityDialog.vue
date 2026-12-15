<template>
  <q-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <q-card class="confirm-card">
      <q-form @submit="onSubmit">
        <q-card-section class="q-pb-none">
          <div class="row items-center no-wrap q-gutter-x-sm">
            <q-icon
              name="lock"
              size="sm"
              color="primary"
            />
            <div class="text-h6">{{ t('title') }}</div>
          </div>
          <div class="text-body2 text-on-surface-variant q-mt-sm">
            {{
              twoFactorEnabled ? t('message.twoFactor') : t('message.password')
            }}
          </div>
        </q-card-section>

        <q-card-section class="q-gutter-y-md">
          <q-input
            v-model="password"
            :label="t('field.password.label')"
            type="password"
            autocomplete="current-password"
            autofocus
            :rules="[
              (val?: string) => !!val || t('field.password.rule.required'),
            ]"
            hide-bottom-space
            outlined
            rounded
            color="primary"
            data-test="confirm-identity-password"
          >
            <template #prepend>
              <q-icon name="password" />
            </template>
          </q-input>

          <two-factor-code-input
            v-if="twoFactorEnabled"
            v-model="otp"
            hide-bottom-space
            outlined
            rounded
            color="primary"
          />

          <q-banner
            v-if="form.error.value"
            dense
            class="error-banner rounded-md"
          >
            <template #avatar>
              <q-icon name="warning" />
            </template>
            {{ form.error.value }}
          </q-banner>
        </q-card-section>

        <q-card-actions align="right">
          <m-btn
            :label="t('action.cancel')"
            color="primary"
            text
            rounded
            @click="onDialogCancel"
          />
          <m-btn
            :label="t('action.confirm')"
            :loading="form.isLoading.value"
            type="submit"
            color="primary"
            rounded
            data-test="confirm-identity-submit"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import { useAPIService } from '@/services/APIService';
import { useProfileStore } from '@/stores/profile-store';
import { useFormSubmission } from '@/composables/formSubmission';
import TwoFactorCodeInput from '@/components/settings/twoFactor/TwoFactorCodeInput.vue';

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();
const { t } = useI18n();
const api = useAPIService();
const profileStore = useProfileStore();
const form = useFormSubmission();

const password = ref<string>('');
const otp = ref<string>('');

const twoFactorEnabled = computed<boolean>(
  () => profileStore.user?.twoFactorEnabled ?? false,
);

function onSubmit() {
  void form.submit(async () => {
    await api.confirmAuthentication({
      password: password.value,
      ...(twoFactorEnabled.value && { otp: otp.value.trim() }),
    });
    onDialogOK();
  });
}
</script>

<style scoped>
.confirm-card {
  width: 440px;
  max-width: 90vw;
}

.error-banner {
  background: var(--md3-error-container);
  color: var(--md3-on-error-container);
}
</style>

<i18n lang="yaml" locale="en">
title: 'Confirm it’s you'
message:
  password: 'For your security, enter your password to continue.'
  twoFactor: 'For your security, enter your password and a code from your authenticator app to continue.'
field:
  password:
    label: 'Password'
    rule:
      required: 'The password is required.'
action:
  cancel: 'Cancel'
  confirm: 'Continue'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Bestätige, dass du es bist'
message:
  password: 'Gib zu deiner Sicherheit dein Passwort ein, um fortzufahren.'
  twoFactor: 'Gib zu deiner Sicherheit dein Passwort und einen Code aus deiner Authentifizierungs-App ein, um fortzufahren.'
field:
  password:
    label: 'Passwort'
    rule:
      required: 'Das Passwort ist erforderlich.'
action:
  cancel: 'Abbrechen'
  confirm: 'Weiter'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Confirmez votre identité'
message:
  password: 'Pour votre sécurité, saisissez votre mot de passe pour continuer.'
  twoFactor: 'Pour votre sécurité, saisissez votre mot de passe et un code de votre application d’authentification pour continuer.'
field:
  password:
    label: 'Mot de passe'
    rule:
      required: 'Le mot de passe est obligatoire.'
action:
  cancel: 'Annuler'
  confirm: 'Continuer'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Potwierdź swoją tożsamość'
message:
  password: 'Ze względów bezpieczeństwa wprowadź hasło, aby kontynuować.'
  twoFactor: 'Ze względów bezpieczeństwa wprowadź hasło i kod z aplikacji uwierzytelniającej, aby kontynuować.'
field:
  password:
    label: 'Hasło'
    rule:
      required: 'Hasło jest wymagane.'
action:
  cancel: 'Anuluj'
  confirm: 'Dalej'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Potvrďte svou totožnost'
message:
  password: 'Z bezpečnostních důvodů zadejte heslo, abyste mohli pokračovat.'
  twoFactor: 'Z bezpečnostních důvodů zadejte heslo a kód z ověřovací aplikace, abyste mohli pokračovat.'
field:
  password:
    label: 'Heslo'
    rule:
      required: 'Heslo je povinné.'
action:
  cancel: 'Zrušit'
  confirm: 'Pokračovat'
</i18n>
