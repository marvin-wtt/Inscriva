<template>
  <div>
    <div>
      <div class="text-body2 text-on-surface-variant q-mb-md">
        {{ t('description') }}
      </div>

      <div
        v-if="last"
        class="text-body2 text-on-surface-variant q-mb-md"
        data-test="totp-disable-last"
      >
        {{ t('last') }}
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
        :label="t('action.disable')"
        color="primary"
        :loading
        :disable="last"
        @click="emit('disable')"
      />
    </div>
  </div>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

const { loading, error, last } = defineProps<{
  loading?: boolean;
  error?: string | null;
  // The user's only second factor, which can't be removed
  last?: boolean;
}>();

const emit = defineEmits<{
  (e: 'disable'): void;
}>();
</script>

<style lang="scss" scoped>
.error-banner {
  background: var(--md3-error-container);
  color: var(--md3-on-error-container);
}
</style>

<i18n lang="yaml" locale="en">
description: 'Two-factor authentication is currently active.'
last: 'To turn it off, add a passkey first. Your account always needs a second factor.'

action:
  disable: 'Disable 2FA'
</i18n>

<i18n lang="yaml" locale="de">
description: 'Die Zwei-Faktor-Authentifizierung ist derzeit aktiv.'
last: 'Um sie auszuschalten, füge zuerst einen Passkey hinzu. Dein Konto braucht immer einen zweiten Faktor.'

action:
  disable: '2FA deaktivieren'
</i18n>

<i18n lang="yaml" locale="fr">
description: "L'authentification à deux facteurs est actuellement active."
last: 'Pour la désactiver, ajoutez d’abord une clé d’accès. Votre compte a toujours besoin d’un second facteur.'

action:
  disable: 'Désactiver 2FA'
</i18n>

<i18n lang="yaml" locale="pl">
description: 'Uwierzytelnianie dwuskładnikowe jest obecnie aktywne.'
last: 'Aby je wyłączyć, najpierw dodaj klucz dostępu. Twoje konto zawsze potrzebuje drugiego składnika.'

action:
  disable: 'Wyłącz 2FA'
</i18n>

<i18n lang="yaml" locale="cs">
description: 'Dvoufázové ověřování je momentálně aktivní.'
last: 'Chcete-li ho vypnout, nejprve přidejte přístupový klíč. Váš účet vždy potřebuje druhý faktor.'

action:
  disable: 'Deaktivovat 2FA'
</i18n>
