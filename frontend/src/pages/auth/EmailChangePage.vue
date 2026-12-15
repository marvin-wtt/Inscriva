<template>
  <q-page class="row justify-center content-center">
    <q-card
      class="auth-card col-xs-12 col-sm-8 col-md-6 col-lg-4"
      :flat="quasar.screen.lt.sm"
    >
      <div class="auth-card-header">
        <q-avatar
          :icon="action === 'confirm' ? 'mark_email_read' : 'restore'"
          color="white"
          text-color="primary"
          size="64px"
          class="auth-card-avatar"
        />
      </div>

      <q-card-section
        class="text-h5 text-weight-bold text-center q-pt-xl q-pb-xs"
      >
        {{ t(`${action}.title`) }}
      </q-card-section>

      <q-card-section
        class="text-body2 text-center text-on-surface-variant q-pt-none q-pb-sm"
        data-test="email-change-message"
      >
        <q-spinner
          v-if="action === 'confirm' && form.isLoading.value"
          color="primary"
          size="32px"
        />
        <template v-else-if="done">{{ t(`${action}.done`) }}</template>
        <template v-else-if="!form.error.value">
          {{ t(`${action}.description`) }}
        </template>
      </q-card-section>

      <q-card-section
        v-if="form.error.value"
        class="text-negative text-center text-bold q-py-sm"
        data-test="error"
      >
        {{ t('invalid') }}
      </q-card-section>

      <q-card-actions
        v-if="action === 'revert' && !done"
        class="q-px-md q-pb-none"
      >
        <m-btn
          :label="t('revert.action')"
          :loading="form.isLoading.value"
          :disable="!token"
          color="error"
          size="lg"
          class="full-width"
          rounded
          data-test="email-change-revert"
          @click="run"
        />
      </q-card-actions>

      <q-card-section class="text-center q-pt-sm q-pb-lg">
        <m-btn
          :label="t('login')"
          :to="{ name: 'login' }"
          color="primary"
          size="lg"
          class="full-width"
          rounded
          outline
        />
      </q-card-section>
    </q-card>
  </q-page>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { useRoute } from 'vue-router';
import { useAPIService } from '@/services/APIService';
import { useFormSubmission } from '@/composables/formSubmission';

const { action } = defineProps<{
  /** `confirm` runs on opening; `revert` waits for a click, so link scanners can't undo a change */
  action: 'confirm' | 'revert';
}>();

const quasar = useQuasar();
const { t } = useI18n();
const route = useRoute();
const api = useAPIService();
const form = useFormSubmission();

const token =
  typeof route.query.token === 'string' ? route.query.token : undefined;
const done = ref(false);

function run() {
  void form.submit(async () => {
    if (!token) {
      throw new Error('Missing token');
    }

    await (action === 'confirm'
      ? api.confirmEmailChange(token)
      : api.revertEmailChange(token));
    done.value = true;
  });
}

if (action === 'confirm') {
  run();
}
</script>

<i18n lang="yaml" locale="en">
confirm:
  title: 'Confirm your new email address'
  description: 'Confirming your new email address…'
  done: 'Your account now uses this email address. Other devices were signed out.'
revert:
  title: 'Undo the email change'
  description: 'Keep your old email address, sign out every device and get a link to choose a new password.'
  action: 'Undo the change'
  done: 'Your email address was restored and every device signed out. Check your inbox for a link to choose a new password.'
invalid: 'This link is invalid or has expired.'
login: 'Go to sign-in'
</i18n>

<i18n lang="yaml" locale="de">
confirm:
  title: 'Bestätige deine neue E-Mail-Adresse'
  description: 'Deine neue E-Mail-Adresse wird bestätigt …'
  done: 'Dein Konto nutzt jetzt diese E-Mail-Adresse. Andere Geräte wurden abgemeldet.'
revert:
  title: 'E-Mail-Änderung rückgängig machen'
  description: 'Behalte deine alte E-Mail-Adresse, melde alle Geräte ab und erhalte einen Link für ein neues Passwort.'
  action: 'Änderung rückgängig machen'
  done: 'Deine E-Mail-Adresse wurde wiederhergestellt und alle Geräte abgemeldet. In deinem Postfach findest du einen Link für ein neues Passwort.'
invalid: 'Dieser Link ist ungültig oder abgelaufen.'
login: 'Zur Anmeldung'
</i18n>

<i18n lang="yaml" locale="fr">
confirm:
  title: 'Confirme ta nouvelle adresse e-mail'
  description: 'Confirmation de ta nouvelle adresse e-mail…'
  done: 'Ton compte utilise maintenant cette adresse e-mail. Les autres appareils ont été déconnectés.'
revert:
  title: 'Annuler le changement d’adresse'
  description: 'Garde ton ancienne adresse e-mail, déconnecte tous les appareils et reçois un lien pour choisir un nouveau mot de passe.'
  action: 'Annuler le changement'
  done: 'Ton adresse e-mail a été rétablie et tous les appareils déconnectés. Regarde dans ta boîte de réception : un lien t’attend pour choisir un nouveau mot de passe.'
invalid: 'Ce lien est invalide ou a expiré.'
login: 'Aller à la connexion'
</i18n>

<i18n lang="yaml" locale="pl">
confirm:
  title: 'Potwierdź nowy adres e-mail'
  description: 'Potwierdzanie nowego adresu e-mail…'
  done: 'Twoje konto używa teraz tego adresu e-mail. Inne urządzenia zostały wylogowane.'
revert:
  title: 'Cofnij zmianę adresu e-mail'
  description: 'Zachowaj stary adres e-mail, wyloguj wszystkie urządzenia i otrzymaj link do ustawienia nowego hasła.'
  action: 'Cofnij zmianę'
  done: 'Twój adres e-mail został przywrócony, a wszystkie urządzenia wylogowane. W skrzynce znajdziesz link do ustawienia nowego hasła.'
invalid: 'Ten link jest nieprawidłowy lub wygasł.'
login: 'Przejdź do logowania'
</i18n>

<i18n lang="yaml" locale="cs">
confirm:
  title: 'Potvrď svou novou e-mailovou adresu'
  description: 'Potvrzování nové e-mailové adresy…'
  done: 'Tvůj účet teď používá tuto e-mailovou adresu. Ostatní zařízení byla odhlášena.'
revert:
  title: 'Vrátit změnu e-mailu'
  description: 'Ponech si starou e-mailovou adresu, odhlas všechna zařízení a získej odkaz na nové heslo.'
  action: 'Vrátit změnu'
  done: 'Tvoje e-mailová adresa byla obnovena a všechna zařízení odhlášena. V e-mailu najdeš odkaz na nové heslo.'
invalid: 'Tento odkaz je neplatný nebo vypršel.'
login: 'Přejít na přihlášení'
</i18n>
