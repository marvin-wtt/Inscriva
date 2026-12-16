<template>
  <page-state-handler
    padding
    class="row justify-center"
  >
    <div class="settings-shell column no-wrap col-12">
      <page-header
        :title="t('title')"
        :subtitle="t('subtitle')"
      />

      <div
        v-if="user"
        class="status row items-center no-wrap rounded-xl"
        :class="protectedAccount ? 'status--ok' : 'status--warning'"
        data-test="security-status"
      >
        <q-icon
          :name="protectedAccount ? 'verified_user' : 'gpp_maybe'"
          size="32px"
        />
        <div class="col">
          <div class="text-subtitle1 text-weight-medium">
            {{ protectedAccount ? t('status.ok') : t('status.missing') }}
          </div>
          <div class="text-body2">
            {{ protectedAccount ? factorSummary : t('status.missingHint') }}
          </div>
        </div>
      </div>

      <settings-group>
        <settings-row
          icon="password"
          :label="t('password.label')"
          :caption="t('password.caption')"
          clickable
          data-test="password-row"
          @click="changePassword"
        />
      </settings-group>

      <settings-group
        :title="t('group.secondFactor')"
        :description="t('group.secondFactorHint')"
      >
        <passkey-rows
          :passkeys="passkeys ?? []"
          :loading="passkeysLoading"
          @add="addPasskey"
          @rename="renamePasskey"
          @remove="removePasskey"
        />

        <settings-row
          icon="smartphone"
          :label="t('app.label')"
          :caption="totpEnabled ? t('app.on') : t('app.off')"
          :clickable="!totpEnabled"
          data-test="totp-row"
          @click="setUpTotp"
        >
          <template #side>
            <q-chip
              v-if="totpEnabled"
              dense
              icon="check_circle"
              class="q-ma-none"
              color="positive-container"
              text-color="on-positive-container"
              :label="t('app.statusOn')"
            />
            <m-btn
              v-else
              :label="t('app.setUp')"
              color="primary"
              tonal
              data-test="totp-setup"
              @click.stop="setUpTotp"
            />
          </template>
        </settings-row>

        <settings-row
          v-if="protectedAccount"
          icon="pin"
          :label="t('recovery.label')"
          :caption="t('recovery.caption')"
          clickable
          data-test="recovery-codes-row"
          @click="showRecoveryCodes"
        />

        <template v-if="totpEnabled">
          <settings-row
            icon="phonelink_erase"
            :label="t('app.disable')"
            danger
            clickable
            :disable="totpLoading"
            data-test="totp-disable"
            @click="disableTotp"
          />
        </template>
      </settings-group>

      <session-list
        :sessions="sessions ?? []"
        :loading="sessionsLoading"
        @sign-out="signOutSession"
        @sign-out-others="signOutOtherSessions"
      />
    </div>
  </page-state-handler>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useQuasar } from 'quasar';
import { storeToRefs } from 'pinia';
import { useI18n } from 'vue-i18n';
import PageHeader from '@/components/common/PageHeader.vue';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import ConfirmDialog from '@/components/common/dialogs/ConfirmDialog.vue';
import SettingsGroup from '@/components/settings/SettingsGroup.vue';
import SettingsRow from '@/components/settings/SettingsRow.vue';
import PasskeyRows from '@/components/settings/PasskeyRows.vue';
import SessionList from '@/components/settings/SessionList.vue';
import PasswordDialog from '@/components/settings/dialogs/PasswordDialog.vue';
import TotpSetupDialog from '@/components/settings/dialogs/TotpSetupDialog.vue';
import RecoveryCodesDialog from '@/components/settings/dialogs/RecoveryCodesDialog.vue';
import { useProfileStore } from '@/stores/profile-store';
import { useTotpStore } from '@/stores/totp-store';
import { usePasskeyStore } from '@/stores/passkey-store';
import { useSessionStore } from '@/stores/session-store';

const { t } = useI18n();
const quasar = useQuasar();

const profileStore = useProfileStore();
const { user, hasSecondFactor: protectedAccount } = storeToRefs(profileStore);

const totpStore = useTotpStore();
const { isLoading: totpLoading, error: totpError } = storeToRefs(totpStore);

const passkeyStore = usePasskeyStore();
const { data: passkeys, isLoading: passkeysLoading } =
  storeToRefs(passkeyStore);
void passkeyStore.fetchData();

const sessionStore = useSessionStore();
const { data: sessions, isLoading: sessionsLoading } =
  storeToRefs(sessionStore);
void sessionStore.fetchData();

const totpEnabled = computed<boolean>(
  () => user.value?.twoFactorEnabled ?? false,
);

const factorSummary = computed<string>(() => {
  const factors: string[] = [];
  if (totpEnabled.value) {
    factors.push(t('app.label'));
  }
  const count = user.value?.passkeyCount ?? 0;
  if (count > 0) {
    factors.push(t('status.passkeys', { count }, count));
  }
  return factors.join(' · ');
});

function changePassword() {
  quasar
    .dialog({
      component: PasswordDialog,
      componentProps: { name: user.value?.name, email: user.value?.email },
    })
    .onOk((password: string) => {
      void profileStore.updateProfile({ password });
    });
}

function setUpTotp() {
  if (!totpEnabled.value) {
    quasar.dialog({ component: TotpSetupDialog });
  }
}

function showRecoveryCodes(generate = false) {
  quasar.dialog({
    component: RecoveryCodesDialog,
    componentProps: { generate },
  });
}

function disableTotp() {
  const lastFactor = (user.value?.passkeyCount ?? 0) === 0;
  quasar
    .dialog({
      component: ConfirmDialog,
      componentProps: {
        title: t('disable.title'),
        message: lastFactor ? t('disable.lastFactor') : t('disable.message'),
        okLabel: t('disable.confirm'),
        color: 'error',
      },
    })
    .onOk(() => void turnOffTotp());
}

async function turnOffTotp() {
  await totpStore.disableTotp();
  if (totpError.value) {
    quasar.notify({ type: 'negative', message: totpError.value });
  }
}

async function addPasskey() {
  try {
    await passkeyStore.addPasskey();
  } catch {
    // Reported by the store; a cancelled ceremony stays silent
    return;
  }

  // The first factor gets its codes; later ones keep the saved codes
  if (user.value?.recoveryCodeCount === 0) {
    showRecoveryCodes(true);
  }
}

function renamePasskey(passkeyId: string, name: string) {
  void passkeyStore.renamePasskey(passkeyId, name);
}

function removePasskey(passkeyId: string) {
  void passkeyStore.deletePasskey(passkeyId);
}

function signOutSession(sessionId: string) {
  void sessionStore.signOut(sessionId);
}

function signOutOtherSessions() {
  void sessionStore.signOutOthers();
}
</script>

<style lang="scss" scoped>
.settings-shell {
  max-width: 720px;
  gap: 28px;
}

.status {
  gap: 16px;
  padding: 16px 20px;

  &--ok {
    background-color: var(--md3-positive-container);
    color: var(--md3-on-positive-container);
  }

  &--warning {
    background-color: var(--md3-warning-container);
    color: var(--md3-on-warning-container);
  }
}
</style>

<i18n lang="yaml" locale="en">
title: 'Sign-in & security'
subtitle: 'How you sign in, and where you are signed in.'
status:
  ok: 'Your account is protected by a second factor'
  missing: 'Your account has no second factor'
  missingHint: 'Add a passkey or an authenticator app to keep using your account.'
  passkeys: 'no passkeys | one passkey | {count} passkeys'
group:
  secondFactor: 'Second factor'
  secondFactorHint: 'Every account needs a passkey or an authenticator app.'
password:
  label: 'Password'
  caption: 'Change your password'
app:
  label: 'Authenticator app'
  on: 'Asks for a code from your app when you sign in'
  off: 'Codes from an app on your phone'
  statusOn: 'On'
  setUp: 'Set up'
  disable: 'Turn off authenticator app'
recovery:
  label: 'Recovery codes'
  caption: 'For when you can’t use your passkey or app'
disable:
  title: 'Turn off the authenticator app?'
  message: 'You can then no longer sign in with a code from your app.'
  lastFactor: 'It is the only second factor of your account: your recovery codes stop working too, and you will have to set up a passkey or an app again before you can continue using it.'
  confirm: 'Turn off'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Anmeldung & Sicherheit'
subtitle: 'Wie du dich anmeldest und wo du angemeldet bist.'
status:
  ok: 'Dein Konto ist mit einem zweiten Faktor geschützt'
  missing: 'Dein Konto hat keinen zweiten Faktor'
  missingHint: 'Füge einen Passkey oder eine Authenticator-App hinzu, um dein Konto weiter zu nutzen.'
  passkeys: 'keine Passkeys | ein Passkey | {count} Passkeys'
group:
  secondFactor: 'Zweiter Faktor'
  secondFactorHint: 'Jedes Konto braucht einen Passkey oder eine Authenticator-App.'
password:
  label: 'Passwort'
  caption: 'Ändere dein Passwort'
app:
  label: 'Authenticator-App'
  on: 'Fragt bei der Anmeldung nach einem Code aus deiner App'
  off: 'Codes aus einer App auf deinem Handy'
  statusOn: 'An'
  setUp: 'Einrichten'
  disable: 'Authenticator-App ausschalten'
recovery:
  label: 'Wiederherstellungscodes'
  caption: 'Falls du deinen Passkey oder deine App nicht verwenden kannst'
disable:
  title: 'Authenticator-App ausschalten?'
  message: 'Du kannst dich dann nicht mehr mit einem Code aus deiner App anmelden.'
  lastFactor: 'Sie ist der einzige zweite Faktor deines Kontos: Auch deine Wiederherstellungscodes funktionieren dann nicht mehr, und du musst erst wieder einen Passkey oder eine App einrichten, bevor du es weiter nutzen kannst.'
  confirm: 'Ausschalten'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Connexion et sécurité'
subtitle: 'Comment vous vous connectez, et où vous êtes connecté.'
status:
  ok: 'Votre compte est protégé par un second facteur'
  missing: 'Votre compte n’a pas de second facteur'
  missingHint: 'Ajoutez une clé d’accès ou une application d’authentification pour continuer à utiliser votre compte.'
  passkeys: 'aucune clé d’accès | une clé d’accès | {count} clés d’accès'
group:
  secondFactor: 'Second facteur'
  secondFactorHint: 'Chaque compte a besoin d’une clé d’accès ou d’une application d’authentification.'
password:
  label: 'Mot de passe'
  caption: 'Changer votre mot de passe'
app:
  label: 'Application d’authentification'
  on: 'Demande un code de votre application à la connexion'
  off: 'Des codes d’une application sur votre téléphone'
  statusOn: 'Activée'
  setUp: 'Configurer'
  disable: 'Désactiver l’application d’authentification'
recovery:
  label: 'Codes de récupération'
  caption: 'Si vous ne pouvez pas utiliser votre clé d’accès ou votre application'
disable:
  title: 'Désactiver l’application d’authentification ?'
  message: 'Vous ne pourrez alors plus vous connecter avec un code de votre application.'
  lastFactor: 'C’est le seul second facteur de votre compte : vos codes de récupération ne fonctionneront plus non plus, et vous devrez configurer à nouveau une clé d’accès ou une application avant de pouvoir continuer à l’utiliser.'
  confirm: 'Désactiver'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Logowanie i bezpieczeństwo'
subtitle: 'Jak się logujesz i gdzie jesteś zalogowany.'
status:
  ok: 'Twoje konto jest chronione drugim składnikiem'
  missing: 'Twoje konto nie ma drugiego składnika'
  missingHint: 'Dodaj klucz dostępu lub aplikację uwierzytelniającą, aby dalej korzystać z konta.'
  passkeys: 'brak kluczy dostępu | jeden klucz dostępu | klucze dostępu: {count}'
group:
  secondFactor: 'Drugi składnik'
  secondFactorHint: 'Każde konto potrzebuje klucza dostępu lub aplikacji uwierzytelniającej.'
password:
  label: 'Hasło'
  caption: 'Zmień hasło'
app:
  label: 'Aplikacja uwierzytelniająca'
  on: 'Przy logowaniu prosi o kod z aplikacji'
  off: 'Kody z aplikacji na telefonie'
  statusOn: 'Włączona'
  setUp: 'Skonfiguruj'
  disable: 'Wyłącz aplikację uwierzytelniającą'
recovery:
  label: 'Kody odzyskiwania'
  caption: 'Gdy nie możesz użyć klucza dostępu ani aplikacji'
disable:
  title: 'Wyłączyć aplikację uwierzytelniającą?'
  message: 'Nie zalogujesz się wtedy kodem z aplikacji.'
  lastFactor: 'To jedyny drugi składnik Twojego konta: kody odzyskiwania też przestaną działać, a zanim będziesz mógł dalej z niego korzystać, musisz ponownie skonfigurować klucz dostępu lub aplikację.'
  confirm: 'Wyłącz'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Přihlášení a zabezpečení'
subtitle: 'Jak se přihlašujete a kde jste přihlášeni.'
status:
  ok: 'Váš účet je chráněn druhým faktorem'
  missing: 'Váš účet nemá druhý faktor'
  missingHint: 'Přidejte přístupový klíč nebo ověřovací aplikaci, abyste mohli účet dál používat.'
  passkeys: 'žádné přístupové klíče | jeden přístupový klíč | přístupové klíče: {count}'
group:
  secondFactor: 'Druhý faktor'
  secondFactorHint: 'Každý účet potřebuje přístupový klíč nebo ověřovací aplikaci.'
password:
  label: 'Heslo'
  caption: 'Změňte své heslo'
app:
  label: 'Ověřovací aplikace'
  on: 'Při přihlášení žádá kód z vaší aplikace'
  off: 'Kódy z aplikace v telefonu'
  statusOn: 'Zapnuto'
  setUp: 'Nastavit'
  disable: 'Vypnout ověřovací aplikaci'
recovery:
  label: 'Kódy pro obnovení'
  caption: 'Pro případ, že nemůžete použít přístupový klíč ani aplikaci'
disable:
  title: 'Vypnout ověřovací aplikaci?'
  message: 'Pak se už nepřihlásíte kódem z aplikace.'
  lastFactor: 'Je to jediný druhý faktor vašeho účtu: přestanou fungovat i kódy pro obnovení a než ho budete moci dál používat, musíte znovu nastavit přístupový klíč nebo aplikaci.'
  confirm: 'Vypnout'
</i18n>
