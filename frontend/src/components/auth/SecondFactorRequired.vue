<template>
  <q-page
    padding
    class="row justify-center items-center"
  >
    <div
      class="column items-center q-gutter-y-md text-center content"
      data-test="second-factor-required"
    >
      <q-icon
        name="key"
        size="64px"
        color="primary"
      />
      <div class="text-h5">
        {{ t('title') }}
      </div>
      <div class="text-body2 text-on-surface-variant">
        {{ admin ? t('message.admin') : t('message.account') }}
      </div>
      <m-btn
        v-if="passkeys"
        :label="t('action.passkey')"
        :loading="adding"
        icon="key"
        color="primary"
        rounded
        no-caps
        data-test="second-factor-passkey"
        @click="addPasskey"
      />
      <m-btn
        :label="t('action.app')"
        :to="{ name: 'settings.security' }"
        :color="passkeys ? undefined : 'primary'"
        :text="passkeys"
        icon="smartphone"
        rounded
        no-caps
      />
    </div>
  </q-page>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { usePasskeyStore } from '@/stores/passkey-store';
import { passkeysSupported } from '@/lib/passkey';

const { admin = false } = defineProps<{
  /** The administrator role, which needs it right away */
  admin?: boolean;
}>();

const { t } = useI18n();
const passkeyStore = usePasskeyStore();

// Passkeys first: no app to install, no code to type
const passkeys = passkeysSupported();
const adding = ref(false);

async function addPasskey() {
  adding.value = true;
  try {
    await passkeyStore.addPasskey();
  } finally {
    adding.value = false;
  }
}
</script>

<style lang="scss" scoped>
.content {
  max-width: 480px;
}
</style>

<i18n lang="yaml" locale="en">
title: 'Secure your account to continue'
message:
  admin: 'Administrator access is only available with a passkey or two-factor authentication.'
  account: 'Your account gives access to other people’s personal data, so it needs a passkey or two-factor authentication.'
action:
  passkey: 'Add a passkey'
  app: 'Use an authenticator app'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Sichere dein Konto, um fortzufahren'
message:
  admin: 'Administratorrechte gibt es nur mit Passkey oder Zwei-Faktor-Authentifizierung.'
  account: 'Über dein Konto erreichst du persönliche Daten anderer, deshalb braucht es einen Passkey oder Zwei-Faktor-Authentifizierung.'
action:
  passkey: 'Passkey hinzufügen'
  app: 'Authenticator-App verwenden'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Sécurisez votre compte pour continuer'
message:
  admin: 'L’accès administrateur n’est disponible qu’avec une clé d’accès ou l’authentification à deux facteurs.'
  account: 'Votre compte donne accès aux données personnelles d’autres personnes : il nécessite une clé d’accès ou l’authentification à deux facteurs.'
action:
  passkey: 'Ajouter une clé d’accès'
  app: 'Utiliser une application d’authentification'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Zabezpiecz konto, aby kontynuować'
message:
  admin: 'Dostęp administratora jest możliwy tylko z kluczem dostępu lub uwierzytelnianiem dwuskładnikowym.'
  account: 'Twoje konto daje dostęp do danych osobowych innych osób, dlatego wymaga klucza dostępu lub uwierzytelniania dwuskładnikowego.'
action:
  passkey: 'Dodaj klucz dostępu'
  app: 'Użyj aplikacji uwierzytelniającej'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Pro pokračování zabezpečte svůj účet'
message:
  admin: 'Přístup správce je dostupný jen s přístupovým klíčem nebo dvoufázovým ověřením.'
  account: 'Váš účet zpřístupňuje osobní údaje jiných lidí, proto vyžaduje přístupový klíč nebo dvoufázové ověření.'
action:
  passkey: 'Přidat přístupový klíč'
  app: 'Použít ověřovací aplikaci'
</i18n>
