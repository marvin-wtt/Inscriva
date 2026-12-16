<template>
  <q-form @submit="onEnable">
    <div>
      <div class="text-body2 text-on-surface-variant q-mb-md">
        {{ t('description') }}
      </div>

      <totp-secret
        :url
        :secret
      />

      <q-input
        v-model="otp"
        :label="t('field.otp.label')"
        :rules="[
          (val?: string) => !!val || t('field.otp.rule.required'),
          (val: string) => val.length === 6 || t('field.otp.rule.invalid'),
        ]"
        hide-bottom-space
        :disable="loading"
        mask="######"
        outlined
        rounded
        color="primary"
        class="otp-field q-mt-md"
      >
        <template #prepend>
          <q-icon name="pin" />
        </template>
      </q-input>

      <q-banner
        v-if="error"
        dense
        class="error-banner rounded-md q-mt-md"
      >
        <template #avatar>
          <q-icon name="warning" />
        </template>
        {{ error }}
      </q-banner>
    </div>

    <div class="row items-center q-gutter-x-sm q-mt-md">
      <m-btn
        :label="t('action.enable')"
        type="submit"
        color="primary"
        :loading
      />
    </div>
  </q-form>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import TotpSecret from '@/components/settings/twoFactor/TotpSecret.vue';

const { t } = useI18n();

const { url, secret, loading, error } = defineProps<{
  url: string;
  secret: string;
  loading?: boolean;
  error?: string | null;
}>();

const emit = defineEmits<{
  (e: 'enable', otp: string): void;
}>();

const otp = ref<string>('');

function onEnable() {
  emit('enable', otp.value);
}
</script>

<style lang="scss" scoped>
.otp-field {
  max-width: 14rem;
}

.error-banner {
  background: var(--md3-error-container);
  color: var(--md3-on-error-container);
}
</style>

<i18n lang="yaml" locale="en">
description: 'Secure your account by enabling two-factor authentication. Scan
  the QR code or use the secret key to set up your authenticator app, then enter
  the OTP to activate.'
field:
  otp:
    label: 'OTP'
    rule:
      required: 'OTP is required.'
      invalid: 'OTP must be 6 digits.'
action:
  enable: 'Enable 2FA'
</i18n>

<i18n lang="yaml" locale="de">
description: 'Sichere dein Konto, indem du die Zwei-Faktor-Authentifizierung
  aktivierst. Scanne den QR-Code oder verwende den geheimen Schlüssel,
  um deine Authentifizierungs-App einzurichten. Gib dann das OTP ein, um die
  Aktivierung abzuschließen.'
field:
  otp:
    label: 'OTP'
    rule:
      required: 'OTP ist erforderlich.'
      invalid: 'OTP muss 6 Ziffern haben.'
action:
  enable: '2FA aktivieren'
</i18n>

<i18n lang="yaml" locale="fr">
description: "Protégez votre compte en activant l'authentification à deux
  facteurs. Scannez le code QR ou utilisez la clé secrète pour configurer votre
  application d'authentification, puis saisissez l'OTP pour activer."
field:
  otp:
    label: 'OTP'
    rule:
      required: "L'OTP est requis."
      invalid: "L'OTP doit contenir 6 chiffres."
action:
  enable: 'Activer 2FA'
</i18n>

<i18n lang="yaml" locale="pl">
description: 'Zabezpiecz swoje konto, włączając uwierzytelnianie dwuskładnikowe. Zeskanuj kod QR lub użyj klucza tajnego, aby skonfigurować aplikację uwierzytelniającą. Następnie wprowadź kod OTP, aby zakończyć aktywację.'
field:
  otp:
    label: 'OTP'
    rule:
      required: 'Kod OTP jest wymagany.'
      invalid: 'Kod OTP musi składać się z 6 cyfr.'
action:
  enable: 'Włącz 2FA'
</i18n>

<i18n lang="yaml" locale="cs">
description: 'Zabezpečte svůj účet aktivací dvoufázového ověřování. Naskenujte QR kód nebo použijte tajný klíč k nastavení ověřovací aplikace. Poté zadejte OTP kód pro dokončení aktivace.'
field:
  otp:
    label: 'OTP'
    rule:
      required: 'OTP kód je povinný.'
      invalid: 'OTP kód musí mít 6 číslic.'
action:
  enable: 'Aktivovat 2FA'
</i18n>
