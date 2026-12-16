<template>
  <!-- Scan, confirm with a code, then save the first recovery codes. -->
  <responsive-dialog
    ref="dialogRef"
    persistent
    @hide="onDialogHide"
  >
    <dialog-card
      :title="step === 'scan' ? t('scan.title') : t('codes.title')"
      :subtitle="step === 'scan' ? t('scan.subtitle') : t('codes.subtitle')"
      :icon="step === 'scan' ? 'qr_code_scanner' : 'key'"
      :width="560"
      closable
      @submit="onSubmit"
      @cancel="onCancel"
    >
      <template v-if="step === 'scan'">
        <div
          v-if="!totp"
          class="row justify-center q-py-lg"
        >
          <q-spinner
            color="primary"
            size="40px"
          />
        </div>
        <div
          v-else
          class="column no-wrap q-gutter-y-md"
        >
          <totp-secret
            :url="totp.url"
            :secret="totp.secret"
          />
          <otp-input
            v-model="otp"
            :length="6"
            :disable="loading"
            required
            data-test="totp"
          />
        </div>
      </template>

      <div
        v-else-if="!recoveryCodes"
        class="row justify-center q-py-lg"
      >
        <q-spinner
          color="primary"
          size="40px"
        />
      </div>
      <recovery-code-list
        v-else
        :codes="recoveryCodes"
      />

      <q-banner
        v-if="error"
        dense
        class="bg-error-container text-on-error-container rounded-md q-mt-md"
      >
        <template #avatar>
          <q-icon name="warning" />
        </template>
        {{ error }}
      </q-banner>

      <template #actions>
        <m-btn
          v-if="step === 'scan'"
          :label="t('action.cancel')"
          color="primary"
          text
          @click="onCancel"
        />
        <m-btn
          :label="step === 'scan' ? t('action.enable') : t('action.done')"
          :loading
          :disable="step === 'scan' ? !totp : !recoveryCodes"
          type="submit"
          color="primary"
          data-test="totp-submit"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import OtpInput from '@/components/auth/OtpInput.vue';
import TotpSecret from '@/components/settings/twoFactor/TotpSecret.vue';
import RecoveryCodeList from '@/components/settings/twoFactor/RecoveryCodeList.vue';
import { useTotpStore } from '@/stores/totp-store';
import { useProfileStore } from '@/stores/profile-store';

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();
const { t } = useI18n();

const profileStore = useProfileStore();
const totpStore = useTotpStore();
const {
  data: totp,
  recoveryCodes,
  isLoading: loading,
  error,
} = storeToRefs(totpStore);

const step = ref<'scan' | 'codes'>('scan');
const otp = ref('');

if (!totp.value) {
  void totpStore.setupTotp();
}

async function onSubmit() {
  if (step.value === 'codes') {
    totpStore.clearRecoveryCodes();
    onDialogOK();
    return;
  }

  await totpStore.enableTotp(otp.value);
  if (!profileStore.user?.twoFactorEnabled) {
    return;
  }

  step.value = 'codes';
  await totpStore.generateRecoveryCodes();
}

// Once enabled, closing only skips saving the codes; the app stays on.
function onCancel() {
  totpStore.clearRecoveryCodes();
  if (step.value === 'codes') {
    onDialogOK();
  } else {
    onDialogCancel();
  }
}
</script>

<i18n lang="yaml" locale="en">
scan:
  title: 'Set up your authenticator app'
  subtitle: 'Scan the QR code with your app, then enter the 6-digit code it shows.'
codes:
  title: 'Save your recovery codes'
  subtitle: 'If you lose your phone, each of these codes signs you in once.'
action:
  cancel: 'Cancel'
  enable: 'Turn on'
  done: 'Done'
</i18n>

<i18n lang="yaml" locale="de">
scan:
  title: 'Authenticator-App einrichten'
  subtitle: 'Scanne den QR-Code mit deiner App und gib dann den 6-stelligen Code ein, den sie anzeigt.'
codes:
  title: 'Speichere deine Wiederherstellungscodes'
  subtitle: 'Falls du dein Handy verlierst, meldet dich jeder dieser Codes einmal an.'
action:
  cancel: 'Abbrechen'
  enable: 'Einschalten'
  done: 'Fertig'
</i18n>

<i18n lang="yaml" locale="fr">
scan:
  title: 'Configurer votre application d’authentification'
  subtitle: 'Scannez le code QR avec votre application, puis saisissez le code à 6 chiffres qu’elle affiche.'
codes:
  title: 'Enregistrez vos codes de récupération'
  subtitle: 'Si vous perdez votre téléphone, chacun de ces codes vous connecte une fois.'
action:
  cancel: 'Annuler'
  enable: 'Activer'
  done: 'Terminé'
</i18n>

<i18n lang="yaml" locale="pl">
scan:
  title: 'Skonfiguruj aplikację uwierzytelniającą'
  subtitle: 'Zeskanuj kod QR w aplikacji, a następnie wpisz wyświetlony 6-cyfrowy kod.'
codes:
  title: 'Zapisz kody odzyskiwania'
  subtitle: 'Jeśli zgubisz telefon, każdy z tych kodów zaloguje cię jeden raz.'
action:
  cancel: 'Anuluj'
  enable: 'Włącz'
  done: 'Gotowe'
</i18n>

<i18n lang="yaml" locale="cs">
scan:
  title: 'Nastavte ověřovací aplikaci'
  subtitle: 'Naskenujte QR kód v aplikaci a zadejte 6místný kód, který zobrazí.'
codes:
  title: 'Uložte si kódy pro obnovení'
  subtitle: 'Pokud ztratíte telefon, každý z těchto kódů vás jednou přihlásí.'
action:
  cancel: 'Zrušit'
  enable: 'Zapnout'
  done: 'Hotovo'
</i18n>
