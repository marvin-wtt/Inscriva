<template>
  <q-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <q-card class="q-dialog-plugin two-factor-suggestion">
      <q-card-section class="column items-center text-center q-pt-lg">
        <q-avatar
          :icon="passkeys ? 'key' : 'shield'"
          color="primary-container"
          text-color="on-primary-container"
          size="72px"
        />
        <div class="text-h5 text-weight-bold q-mt-md">
          {{ t('title') }}
        </div>
      </q-card-section>

      <q-card-section class="text-body2 text-center q-pt-none">
        {{ passkeys ? t('description.passkey') : t('description.twoFactor') }}
      </q-card-section>

      <q-card-section class="q-pt-none">
        <q-checkbox
          v-model="dontRemind"
          :label="t('dontRemind')"
          size="sm"
          dense
        />
      </q-card-section>

      <q-card-actions
        align="right"
        class="q-px-md q-pb-md"
      >
        <q-btn
          :label="t('action.later')"
          color="primary"
          flat
          rounded
          @click="onLater"
        />
        <q-btn
          :label="passkeys ? t('action.passkey') : t('action.enable')"
          color="primary"
          rounded
          @click="onEnable"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import { passkeysSupported } from '@/lib/passkey';

export interface TwoFactorSuggestionResult {
  /** `passkey`: add one right away; `settings`: open the security settings */
  action: 'passkey' | 'settings' | 'later';
  dontRemind: boolean;
}

const { t } = useI18n();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK } = useDialogPluginComponent();

const dontRemind = ref<boolean>(false);
// Passkeys first: no app to install, no code to type
const passkeys = passkeysSupported();

function close(action: TwoFactorSuggestionResult['action']) {
  onDialogOK({
    action,
    dontRemind: dontRemind.value,
  } satisfies TwoFactorSuggestionResult);
}

function onEnable() {
  close(passkeys ? 'passkey' : 'settings');
}

function onLater() {
  close('later');
}
</script>

<style scoped lang="scss">
.two-factor-suggestion {
  max-width: 420px;
}
</style>

<i18n lang="yaml" locale="en">
title: 'Secure your account'
description:
  passkey: 'Sign in with your fingerprint, face or screen lock: a passkey is safer than a password and there is nothing to type.'
  twoFactor: 'Add a second factor, so your account stays safe even if your password is stolen. It only takes a minute.'
dontRemind: "Don't remind me again"
action:
  passkey: 'Add a passkey'
  enable: 'Set up now'
  later: 'Maybe later'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Sichere dein Konto'
description:
  passkey: 'Melde dich mit Fingerabdruck, Gesicht oder Bildschirmsperre an: Ein Passkey ist sicherer als ein Passwort, und du musst nichts eintippen.'
  twoFactor: 'Füge einen zweiten Faktor hinzu, damit dein Konto sicher bleibt, auch wenn dein Passwort gestohlen wird. Es dauert nur eine Minute.'
dontRemind: 'Nicht mehr erinnern'
action:
  passkey: 'Passkey hinzufügen'
  enable: 'Jetzt einrichten'
  later: 'Später'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Sécurisez votre compte'
description:
  passkey: 'Connectez-vous avec votre empreinte, votre visage ou le verrouillage de l’écran : une clé d’accès est plus sûre qu’un mot de passe et il n’y a rien à saisir.'
  twoFactor: 'Ajoutez un second facteur pour que votre compte reste protégé même si votre mot de passe est volé. Cela ne prend qu’une minute.'
dontRemind: 'Ne plus me le rappeler'
action:
  passkey: 'Ajouter une clé d’accès'
  enable: 'Configurer maintenant'
  later: 'Plus tard'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Zabezpiecz swoje konto'
description:
  passkey: 'Loguj się odciskiem palca, twarzą lub blokadą ekranu: klucz dostępu jest bezpieczniejszy niż hasło i nie trzeba niczego wpisywać.'
  twoFactor: 'Dodaj drugi składnik, aby konto było bezpieczne nawet po kradzieży hasła. To zajmie tylko minutę.'
dontRemind: 'Nie przypominaj mi więcej'
action:
  passkey: 'Dodaj klucz dostępu'
  enable: 'Skonfiguruj teraz'
  later: 'Może później'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Zabezpečte svůj účet'
description:
  passkey: 'Přihlašujte se otiskem prstu, obličejem nebo zámkem obrazovky: přístupový klíč je bezpečnější než heslo a nic se nepíše.'
  twoFactor: 'Přidejte druhý faktor, aby byl váš účet v bezpečí i při odcizení hesla. Zabere to jen minutu.'
dontRemind: 'Už nepřipomínat'
action:
  passkey: 'Přidat přístupový klíč'
  enable: 'Nastavit nyní'
  later: 'Možná později'
</i18n>
