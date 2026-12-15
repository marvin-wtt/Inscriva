<template>
  <div>
    <div class="text-body2 text-on-surface-variant q-mb-md">
      {{ t('description') }}
    </div>

    <q-list
      separator
      data-test="session-list"
    >
      <q-item
        v-for="session in devices"
        :key="session.id"
        class="q-px-none"
        data-test="session"
      >
        <q-item-section avatar>
          <q-icon :name="session.icon" />
        </q-item-section>

        <q-item-section>
          <q-item-label>{{ session.label }}</q-item-label>
          <q-item-label caption>
            {{ t('lastActive', { date: d(session.lastUsedAt, 'dateTime') }) }}
          </q-item-label>
          <q-item-label caption>
            {{ t('signedIn', { date: d(session.startedAt, 'date') }) }}
          </q-item-label>
        </q-item-section>

        <q-item-section side>
          <q-chip
            v-if="session.current"
            dense
            square
            class="q-ma-none"
            color="primary-container"
            text-color="on-primary-container"
            :label="t('current')"
          />
          <m-btn
            v-else
            :label="t('action.signOut')"
            color="primary"
            text
            rounded
            :disable="loading"
            data-test="session-sign-out"
            @click="emit('signOut', session.id)"
          />
        </q-item-section>
      </q-item>
    </q-list>

    <div
      v-if="hasOthers"
      class="row q-mt-md"
    >
      <m-btn
        :label="t('action.signOutOthers')"
        color="error"
        tonal
        rounded
        :loading
        data-test="session-sign-out-others"
        @click="emit('signOutOthers')"
      />
    </div>
  </div>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Bowser from 'bowser';
import type { UserSession } from '@inscriva/common/entities';

const { t, d } = useI18n();

const { sessions, loading } = defineProps<{
  sessions: UserSession[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  (e: 'signOut', sessionId: string): void;
  (e: 'signOutOthers'): void;
}>();

const PLATFORM_ICONS: Record<string, string> = {
  mobile: 'smartphone',
  tablet: 'tablet',
};

const devices = computed(() =>
  sessions.map((session) => ({ ...session, ...describeDevice(session) })),
);

const hasOthers = computed<boolean>(() =>
  sessions.some((session) => !session.current),
);

// "Firefox on Windows" from the user agent the browser sent at sign-in
function describeDevice(session: UserSession) {
  if (!session.userAgent) {
    return { label: t('unknownDevice'), icon: 'devices' };
  }

  const parser = Bowser.getParser(session.userAgent);
  const browser = parser.getBrowserName();
  const os = parser.getOSName();

  return {
    label:
      browser && os
        ? t('browserOn', { browser, os })
        : browser || os || t('unknownDevice'),
    icon: PLATFORM_ICONS[parser.getPlatformType()] ?? 'computer',
  };
}
</script>

<i18n lang="yaml" locale="en">
description: 'Devices and apps currently signed in to your account. Sign out any you do not recognise.'
browserOn: '{browser} on {os}'
unknownDevice: 'Unknown device'
lastActive: 'Last active {date}'
signedIn: 'Signed in {date}'
current: 'This device'
action:
  signOut: 'Sign out'
  signOutOthers: 'Sign out all other devices'
</i18n>

<i18n lang="yaml" locale="de">
description: 'Geräte und Apps, die gerade bei deinem Konto angemeldet sind. Melde alle ab, die du nicht kennst.'
browserOn: '{browser} auf {os}'
unknownDevice: 'Unbekanntes Gerät'
lastActive: 'Zuletzt aktiv {date}'
signedIn: 'Angemeldet am {date}'
current: 'Dieses Gerät'
action:
  signOut: 'Abmelden'
  signOutOthers: 'Alle anderen Geräte abmelden'
</i18n>

<i18n lang="yaml" locale="fr">
description: 'Appareils et applications actuellement connectés à votre compte. Déconnectez ceux que vous ne reconnaissez pas.'
browserOn: '{browser} sur {os}'
unknownDevice: 'Appareil inconnu'
lastActive: 'Dernière activité {date}'
signedIn: 'Connecté le {date}'
current: 'Cet appareil'
action:
  signOut: 'Déconnecter'
  signOutOthers: 'Déconnecter tous les autres appareils'
</i18n>

<i18n lang="yaml" locale="pl">
description: 'Urządzenia i aplikacje zalogowane obecnie na Twoje konto. Wyloguj te, których nie rozpoznajesz.'
browserOn: '{browser} w systemie {os}'
unknownDevice: 'Nieznane urządzenie'
lastActive: 'Ostatnia aktywność {date}'
signedIn: 'Zalogowano {date}'
current: 'To urządzenie'
action:
  signOut: 'Wyloguj'
  signOutOthers: 'Wyloguj wszystkie inne urządzenia'
</i18n>

<i18n lang="yaml" locale="cs">
description: 'Zařízení a aplikace, které jsou právě přihlášené k vašemu účtu. Odhlaste ta, která nepoznáváte.'
browserOn: '{browser} v systému {os}'
unknownDevice: 'Neznámé zařízení'
lastActive: 'Naposledy aktivní {date}'
signedIn: 'Přihlášeno {date}'
current: 'Toto zařízení'
action:
  signOut: 'Odhlásit'
  signOutOthers: 'Odhlásit všechna ostatní zařízení'
</i18n>
