<template>
  <div>
    <div>
      <div class="text-body2 text-on-surface-variant q-mb-md">
        {{ t('description') }}
      </div>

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
        :label="t('action.generate')"
        color="primary"
        :loading
        @click="emit('setup')"
      />
    </div>
  </div>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

const { loading, error } = defineProps<{
  loading?: boolean;
  error?: string | null;
}>();

const emit = defineEmits<{
  (e: 'setup'): void;
}>();
</script>

<style lang="scss" scoped>
.error-banner {
  background: var(--md3-error-container);
  color: var(--md3-on-error-container);
}
</style>

<i18n lang="yaml" locale="en">
description: 'Generate a QR code and scan it with your authenticator app to secure your account with two-factor authentication.'
action:
  generate: 'Generate QR Code'
</i18n>

<i18n lang="yaml" locale="de">
description: 'Erzeuge einen QR-Code und scanne ihn mit deiner Authentifizierungs-App, um dein Konto mit der Zwei-Faktor-Authentifizierung zu sichern.'
action:
  generate: 'QR-Code generieren'
</i18n>

<i18n lang="yaml" locale="fr">
description: "Générez un code QR et scannez-le avec votre application d'authentification pour sécuriser votre compte avec l'authentification à deux facteurs."
action:
  generate: 'Générer un code QR'
</i18n>

<i18n lang="yaml" locale="pl">
description: 'Wygeneruj kod QR i zeskanuj go aplikacją uwierzytelniającą, aby zabezpieczyć konto uwierzytelnianiem dwuskładnikowym.'
action:
  generate: 'Wygeneruj kod QR'
</i18n>

<i18n lang="yaml" locale="cs">
description: 'Vygenerujte QR kód a naskenujte ho ověřovací aplikací, abyste svůj účet zabezpečili dvoufázovým ověřováním.'
action:
  generate: 'Vygenerovat QR kód'
</i18n>
