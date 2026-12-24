<template>
  <auth-panel
    v-if="step === 'choose'"
    icon="shield"
    :title="t('choose.title')"
    :description="admin ? t('choose.admin') : t('choose.account')"
    data-test="second-factor-required"
  >
    <q-list class="method-list column">
      <q-item
        v-if="passkeys"
        :disable="adding"
        class="method rounded-lg"
        data-test="second-factor-passkey"
        clickable
        @click="addPasskey"
      >
        <q-item-section avatar>
          <q-spinner
            v-if="adding"
            color="primary"
            size="24px"
          />
          <q-icon
            v-else
            name="key"
            color="primary"
          />
        </q-item-section>
        <q-item-section>
          <q-item-label class="text-weight-bold">
            {{ t('method.passkey.title') }}
          </q-item-label>
          <q-item-label caption>
            {{ t('method.passkey.description') }}
          </q-item-label>
        </q-item-section>
        <q-item-section side>
          <q-badge
            :label="t('recommended')"
            class="recommended"
          />
        </q-item-section>
      </q-item>

      <q-item
        :disable="adding"
        class="method rounded-lg"
        data-test="second-factor-app"
        clickable
        @click="startApp"
      >
        <q-item-section avatar>
          <q-icon
            name="smartphone"
            color="primary"
          />
        </q-item-section>
        <q-item-section>
          <q-item-label class="text-weight-bold">
            {{ t('method.app.title') }}
          </q-item-label>
          <q-item-label caption>
            {{ t('method.app.description') }}
          </q-item-label>
        </q-item-section>
        <q-item-section side>
          <q-icon name="chevron_right" />
        </q-item-section>
      </q-item>
    </q-list>

    <template #actions>
      <m-btn
        :label="t('action.logout')"
        :loading="loggingOut"
        color="primary"
        data-test="logout"
        rounded
        flat
        @click="logout"
      />
    </template>
  </auth-panel>

  <auth-panel
    v-else-if="step === 'app'"
    icon="smartphone"
    :title="t('app.title')"
    :description="t('app.description')"
    :error
    data-test="second-factor-app-form"
    @submit="enableApp"
  >
    <div
      v-if="!totp"
      class="row justify-center q-py-lg"
    >
      <q-spinner
        color="primary"
        size="40px"
      />
    </div>
    <template v-else>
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
    </template>

    <template #actions>
      <m-btn
        :label="t('action.enable')"
        :loading
        :disable="!totp"
        type="submit"
        color="primary"
        size="lg"
        data-test="submit"
        rounded
        unelevated
      />
      <m-btn
        :label="t('action.other')"
        :disable="loading"
        color="primary"
        rounded
        flat
        @click="step = 'choose'"
      />
    </template>
  </auth-panel>

  <auth-panel
    v-else
    icon="key"
    :title="t('recovery.title')"
    :description="t('recovery.description')"
    :error="codesError"
    data-test="second-factor-recovery"
  >
    <div
      v-if="!recoveryCodes && !codesError"
      class="row justify-center q-py-lg"
    >
      <q-spinner
        color="primary"
        size="40px"
      />
    </div>
    <recovery-code-list
      v-else-if="recoveryCodes"
      :codes="recoveryCodes"
    />

    <template #actions>
      <m-btn
        :label="t('action.continue')"
        :loading="continuing"
        :disable="!recoveryCodes && !codesError"
        color="primary"
        size="lg"
        data-test="continue"
        rounded
        unelevated
        @click="finish"
      />
    </template>
  </auth-panel>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { storeToRefs } from 'pinia';
import { useRoute } from 'vue-router';
import AuthPanel from '@/components/auth/AuthPanel.vue';
import OtpInput from '@/components/auth/OtpInput.vue';
import TotpSecret from '@/components/settings/twoFactor/TotpSecret.vue';
import RecoveryCodeList from '@/components/settings/twoFactor/RecoveryCodeList.vue';
import { useAuthStore } from '@/stores/auth-store';
import { useProfileStore } from '@/stores/profile-store';
import { usePasskeyStore } from '@/stores/passkey-store';
import { useTotpStore } from '@/stores/totp-store';
import { useRecoveryCodeStore } from '@/stores/recovery-code-store';
import { passkeysSupported } from '@/lib/passkey';

const { t } = useI18n();
const route = useRoute();
const authStore = useAuthStore();
const profileStore = useProfileStore();
const { hasSecondFactor, user } = storeToRefs(profileStore);
const passkeyStore = usePasskeyStore();
const totpStore = useTotpStore();
const { data: totp, isLoading: loading, error } = storeToRefs(totpStore);
const recoveryCodeStore = useRecoveryCodeStore();
const { codes: recoveryCodes, error: codesError } =
  storeToRefs(recoveryCodeStore);

// Choose a method; the app path then runs through setup and recovery codes
const step = ref<'choose' | 'app' | 'recovery'>('choose');

const admin = computed<boolean>(() => user.value?.role === 'ADMIN');

// Passkeys first: no app to install, no code to type
const passkeys = passkeysSupported();
const adding = ref(false);
const otp = ref('');
const continuing = ref(false);
const loggingOut = ref(false);

// A factor added elsewhere completes the step on its own. One added here
// stays on the page until its recovery codes are saved.
watch(
  hasSecondFactor,
  (secured) => {
    if (secured && step.value === 'choose' && !adding.value) {
      void finish();
    }
  },
  { immediate: true },
);

async function addPasskey() {
  adding.value = true;
  try {
    await passkeyStore.addPasskey();
  } catch {
    // Reported by the store; a cancelled ceremony stays silent
    return;
  } finally {
    adding.value = false;
  }

  await showRecoveryCodes();
}

async function showRecoveryCodes() {
  step.value = 'recovery';
  await recoveryCodeStore.generate();
}

function startApp() {
  step.value = 'app';
  otp.value = '';
  if (!totp.value) {
    void totpStore.setupTotp();
  }
}

async function enableApp() {
  await totpStore.enableTotp(otp.value);
  if (!user.value?.twoFactorEnabled) {
    return;
  }

  await showRecoveryCodes();
}

async function finish() {
  continuing.value = true;
  try {
    recoveryCodeStore.clear();
    await authStore.continueToOrigin();
  } finally {
    continuing.value = false;
  }
}

async function logout() {
  loggingOut.value = true;
  try {
    await authStore.logout({ name: 'login', query: route.query });
  } finally {
    loggingOut.value = false;
  }
}
</script>

<style scoped>
.method-list {
  gap: 12px;
}

.method {
  min-height: 72px;
  border: 1px solid var(--md3-outline-variant);
}

.recommended {
  background: var(--md3-tertiary-container);
  color: var(--md3-on-tertiary-container);
}
</style>

<i18n lang="yaml" locale="en">
recommended: 'Recommended'
choose:
  title: 'Secure your account to continue'
  admin: 'Administrator access is only available with a passkey or two-factor authentication.'
  account: 'Your account gives access to other people’s personal data, so it needs a passkey or two-factor authentication.'
method:
  passkey:
    title: 'Add a passkey'
    description: 'Sign in with your fingerprint, face or screen lock. No app, no codes.'
  app:
    title: 'Use an authenticator app'
    description: 'Enter a 6-digit code from an app on your phone.'
app:
  title: 'Set up your authenticator app'
  description: 'Scan the QR code with your app, then enter the 6-digit code it shows.'
recovery:
  title: 'In case you lose your device'
  description: 'Your account is secured. If you can’t use your passkey or your phone one day, these recovery codes get you back in, together with your password.'
action:
  enable: 'Turn on'
  other: 'Choose another method'
  continue: 'Continue'
  logout: 'Log out'
</i18n>

<i18n lang="yaml" locale="de">
recommended: 'Empfohlen'
choose:
  title: 'Sichere dein Konto, um fortzufahren'
  admin: 'Administratorrechte gibt es nur mit Passkey oder Zwei-Faktor-Authentifizierung.'
  account: 'Über dein Konto erreichst du persönliche Daten anderer, deshalb braucht es einen Passkey oder Zwei-Faktor-Authentifizierung.'
method:
  passkey:
    title: 'Passkey hinzufügen'
    description: 'Melde dich mit Fingerabdruck, Gesicht oder Bildschirmsperre an. Ohne App, ohne Codes.'
  app:
    title: 'Authenticator-App verwenden'
    description: 'Gib einen 6-stelligen Code aus einer App auf deinem Handy ein.'
app:
  title: 'Authenticator-App einrichten'
  description: 'Scanne den QR-Code mit deiner App und gib dann den 6-stelligen Code ein, den sie anzeigt.'
recovery:
  title: 'Falls du dein Gerät verlierst'
  description: 'Dein Konto ist gesichert. Kannst du deinen Passkey oder dein Handy einmal nicht verwenden, kommst du mit diesen Wiederherstellungscodes und deinem Passwort wieder hinein.'
action:
  enable: 'Aktivieren'
  other: 'Andere Methode wählen'
  continue: 'Weiter'
  logout: 'Abmelden'
</i18n>

<i18n lang="yaml" locale="fr">
recommended: 'Recommandé'
choose:
  title: 'Sécurisez votre compte pour continuer'
  admin: 'L’accès administrateur n’est disponible qu’avec une clé d’accès ou l’authentification à deux facteurs.'
  account: 'Votre compte donne accès aux données personnelles d’autres personnes : il nécessite une clé d’accès ou l’authentification à deux facteurs.'
method:
  passkey:
    title: 'Ajouter une clé d’accès'
    description: 'Connectez-vous avec votre empreinte, votre visage ou le verrouillage de l’écran. Sans application ni code.'
  app:
    title: 'Utiliser une application d’authentification'
    description: 'Saisissez un code à 6 chiffres affiché par une application sur votre téléphone.'
app:
  title: 'Configurer votre application d’authentification'
  description: 'Scannez le code QR avec votre application, puis saisissez le code à 6 chiffres qu’elle affiche.'
recovery:
  title: 'Si vous perdez votre appareil'
  description: 'Votre compte est sécurisé. Si un jour vous ne pouvez pas utiliser votre clé d’accès ou votre téléphone, ces codes de récupération et votre mot de passe vous permettront de vous reconnecter.'
action:
  enable: 'Activer'
  other: 'Choisir une autre méthode'
  continue: 'Continuer'
  logout: 'Se déconnecter'
</i18n>

<i18n lang="yaml" locale="pl">
recommended: 'Zalecane'
choose:
  title: 'Zabezpiecz konto, aby kontynuować'
  admin: 'Dostęp administratora jest możliwy tylko z kluczem dostępu lub uwierzytelnianiem dwuskładnikowym.'
  account: 'Twoje konto daje dostęp do danych osobowych innych osób, dlatego wymaga klucza dostępu lub uwierzytelniania dwuskładnikowego.'
method:
  passkey:
    title: 'Dodaj klucz dostępu'
    description: 'Loguj się odciskiem palca, twarzą lub blokadą ekranu. Bez aplikacji i kodów.'
  app:
    title: 'Użyj aplikacji uwierzytelniającej'
    description: 'Wpisz 6-cyfrowy kod z aplikacji na telefonie.'
app:
  title: 'Skonfiguruj aplikację uwierzytelniającą'
  description: 'Zeskanuj kod QR w aplikacji, a następnie wpisz wyświetlony 6-cyfrowy kod.'
recovery:
  title: 'Na wypadek utraty urządzenia'
  description: 'Twoje konto jest zabezpieczone. Jeśli kiedyś nie będziesz móc użyć klucza dostępu ani telefonu, zalogujesz się hasłem i jednym z tych kodów odzyskiwania.'
action:
  enable: 'Włącz'
  other: 'Wybierz inną metodę'
  continue: 'Dalej'
  logout: 'Wyloguj się'
</i18n>

<i18n lang="yaml" locale="cs">
recommended: 'Doporučeno'
choose:
  title: 'Pro pokračování zabezpečte svůj účet'
  admin: 'Přístup správce je dostupný jen s přístupovým klíčem nebo dvoufázovým ověřením.'
  account: 'Váš účet zpřístupňuje osobní údaje jiných lidí, proto vyžaduje přístupový klíč nebo dvoufázové ověření.'
method:
  passkey:
    title: 'Přidat přístupový klíč'
    description: 'Přihlaste se otiskem prstu, obličejem nebo zámkem obrazovky. Bez aplikace a kódů.'
  app:
    title: 'Použít ověřovací aplikaci'
    description: 'Zadejte 6místný kód z aplikace v telefonu.'
app:
  title: 'Nastavte ověřovací aplikaci'
  description: 'Naskenujte QR kód v aplikaci a zadejte 6místný kód, který zobrazí.'
recovery:
  title: 'Pro případ ztráty zařízení'
  description: 'Váš účet je zabezpečený. Pokud někdy nebudete moci použít přístupový klíč ani telefon, dostanete se zpět pomocí hesla a jednoho z těchto kódů pro obnovení.'
action:
  enable: 'Zapnout'
  other: 'Zvolit jinou metodu'
  continue: 'Pokračovat'
  logout: 'Odhlásit se'
</i18n>
