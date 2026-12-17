<template>
  <div class="totp-secret row q-col-gutter-md items-start">
    <div class="col-12 col-sm-auto">
      <div class="qr-frame">
        <qr-code
          :value="url"
          :margin="2"
        />
      </div>
    </div>

    <div class="col-12 col-sm column q-gutter-sm">
      <div>
        <div class="text-caption text-on-surface-variant">
          {{ t('secret') }}
        </div>
        <code
          class="secret-key"
          data-test="totp-secret"
        >
          {{ secret }}
        </code>
      </div>

      <div class="text-body2 text-on-surface-variant">
        {{ t('secretInstructions') }}
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import QrCode from '@/components/common/QrCode.vue';

const { url, secret } = defineProps<{
  url: string;
  secret: string;
}>();

const { t } = useI18n();
</script>

<style lang="scss" scoped>
// The QR needs a light ground to stay scannable in dark mode.
.qr-frame {
  display: inline-flex;
  padding: 8px;
  border-radius: 12px;
  background: #fff;
}

.secret-key {
  display: inline-block;
  font-family: monospace;
  font-size: 1rem;
  letter-spacing: 1px;
  padding: 6px 10px;
  border-radius: 8px;
  overflow-wrap: anywhere;
  background: var(--md3-surface-container-high);
  color: var(--md3-on-surface);
}
</style>

<i18n lang="yaml" locale="en">
secret: 'Secret Key'
secretInstructions: 'You can use this key to manually configure two-factor
  authentication if needed.'
</i18n>

<i18n lang="yaml" locale="de">
secret: 'Geheimer Schlüssel'
secretInstructions: 'Du kannst diesen Schlüssel verwenden, um die
  Zwei-Faktor-Authentifizierung manuell zu konfigurieren, falls erforderlich.'
</i18n>

<i18n lang="yaml" locale="fr">
secret: 'Clé secrète'
secretInstructions: "Vous pouvez utiliser cette clé pour configurer manuellement
  l'authentification à deux facteurs si nécessaire."
</i18n>

<i18n lang="yaml" locale="pl">
secret: 'Klucz tajny'
secretInstructions: 'Możesz użyć tego klucza, aby ręcznie skonfigurować uwierzytelnianie dwuskładnikowe, jeśli to konieczne.'
</i18n>

<i18n lang="yaml" locale="cs">
secret: 'Tajný klíč'
secretInstructions: 'Tento klíč můžete použít pro ruční nastavení dvoufázového ověřování, pokud je to nutné.'
</i18n>
