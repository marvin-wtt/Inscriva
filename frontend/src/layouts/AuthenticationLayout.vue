<template>
  <q-layout view="hHh Lpr fFf">
    <q-page-container>
      <div class="auth-shell row no-wrap">
        <aside
          v-if="quasar.screen.gt.sm"
          class="auth-brand column no-wrap justify-between bg-primary-container text-on-primary-container"
        >
          <router-link
            to="/"
            class="self-start"
          >
            <img
              :src="logo"
              :alt="appName()"
              class="auth-brand__logo"
            />
          </router-link>

          <div class="column q-gutter-y-xl">
            <svg
              class="auth-brand__art"
              viewBox="0 0 440 290"
              aria-hidden="true"
            >
              <rect
                x="120"
                y="0"
                width="300"
                height="170"
                rx="28"
                class="art-back"
              />
              <rect
                x="64"
                y="56"
                width="300"
                height="170"
                rx="28"
                class="art-middle"
              />
              <rect
                x="8"
                y="112"
                width="300"
                height="170"
                rx="28"
                class="art-front"
              />
              <circle
                cx="72"
                cy="176"
                r="24"
                class="art-detail"
              />
              <path
                d="M36 250 C38 226 54 214 72 214 C90 214 106 226 108 250 Z"
                class="art-detail"
              />
              <rect
                x="132"
                y="160"
                width="140"
                height="14"
                rx="7"
                class="art-detail"
              />
              <rect
                x="132"
                y="190"
                width="96"
                height="14"
                rx="7"
                class="art-detail art-faint"
              />
              <rect
                x="132"
                y="236"
                width="64"
                height="26"
                rx="13"
                class="art-chip"
              />
            </svg>

            <div class="auth-brand__text column q-gutter-y-sm">
              <h2 class="auth-brand__headline">{{ t('brand.headline') }}</h2>
              <p class="auth-brand__tagline">{{ t('brand.tagline') }}</p>
            </div>
          </div>

          <auth-footer-links />
        </aside>

        <div class="auth-main column no-wrap">
          <header class="auth-topbar row items-center no-wrap">
            <router-link
              v-if="!quasar.screen.gt.sm"
              to="/"
            >
              <img
                :src="logo"
                :alt="appName()"
                class="auth-topbar__logo"
              />
            </router-link>
            <q-space />
            <locale-switch
              flat
              round
            />
            <q-btn
              :icon="quasar.dark.isActive ? 'light_mode' : 'dark_mode'"
              :aria-label="t(quasar.dark.isActive ? 'light_mode' : 'dark_mode')"
              flat
              round
              @click="quasar.dark.toggle()"
            />
          </header>

          <div class="auth-content">
            <router-view />
          </div>

          <auth-footer-links
            v-if="!quasar.screen.gt.sm"
            class="auth-main__footer"
          />
        </div>
      </div>
    </q-page-container>
  </q-layout>
</template>

<script lang="ts" setup>
import { computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { useAuthStore } from '@/stores/auth-store';
import { appName } from '@/utils/appName';
import LocaleSwitch from '@/components/common/localization/LocaleSwitch.vue';
import AuthFooterLinks from '@/components/auth/AuthFooterLinks.vue';
import logoLight from '@/assets/brand/horizontal-light.svg';
import logoDark from '@/assets/brand/horizontal-dark.svg';

const quasar = useQuasar();
const { t } = useI18n();
const authStore = useAuthStore();

// The logo is drawn in fixed brand colors, one variant per surface tone.
const logo = computed<string>(() =>
  quasar.dark.isActive ? logoDark : logoLight,
);

onMounted(async () => {
  // TODO Why force?
  await authStore.init(true);
});
</script>

<style scoped>
.auth-shell {
  min-height: 100dvh;
  background: var(--md3-surface);
}

/* Desktop: the brand panel stays put while a long form scrolls. */
.auth-brand {
  position: sticky;
  top: 0;
  flex: 0 0 min(40%, 600px);
  height: 100dvh;
  box-sizing: border-box;
  padding: 48px 56px;
  border-radius: 0 32px 32px 0;
}

.auth-brand__logo {
  display: block;
  height: 40px;
}

.auth-brand__art {
  width: 100%;
  max-width: 440px;
  height: auto;
}

.art-back {
  fill: var(--md3-primary);
  opacity: 0.3;
}

.art-middle {
  fill: var(--md3-primary);
  opacity: 0.6;
}

.art-front {
  fill: var(--md3-primary);
}

.art-detail {
  fill: var(--md3-on-primary);
}

.art-faint {
  opacity: 0.5;
}

.art-chip {
  fill: var(--md3-tertiary-container);
}

.auth-brand__text {
  max-width: 440px;
}

.auth-brand__headline {
  margin: 0;
  font-size: 2.125rem;
  line-height: 2.625rem;
  font-weight: 800;
  letter-spacing: -0.5px;
}

.auth-brand__tagline {
  margin: 0;
  font-size: 1.0625rem;
  line-height: 1.625rem;
  opacity: 0.85;
}

.auth-main {
  flex: 1;
  min-width: 0;
  padding: 16px 24px 24px;
  gap: 16px;
}

.auth-topbar {
  gap: 4px;
  min-height: 48px;
}

.auth-topbar__logo {
  display: block;
  height: 28px;
}

.auth-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

/* Tablet: a centred card on a tinted ground. */
@media (min-width: 600px) and (max-width: 1023.98px) {
  .auth-shell {
    background: var(--md3-surface-container);
  }

  .auth-main {
    padding: 24px 40px 32px;
  }

  .auth-topbar__logo {
    height: 34px;
  }

  .auth-content {
    align-items: center;
  }

  .auth-content :deep(.auth-page) {
    width: 480px;
    box-sizing: border-box;
    padding: 40px;
    border-radius: 28px;
    background: var(--md3-surface);
  }
}

@media (min-width: 1024px) {
  .auth-main {
    padding: 32px 48px;
  }
}

/* Phone: no card; the page fills the screen below the top bar. */
@media (max-width: 599.98px) {
  .auth-content {
    justify-content: flex-start;
    padding-top: 8px;
  }

  .auth-content :deep(.auth-page) {
    flex: 1;
  }
}
</style>

<i18n lang="yaml" locale="en">
dark_mode: 'Dark mode'
light_mode: 'Light mode'
brand:
  headline: 'Registrations for camps, seminars and workshops.'
  tagline: 'Plan the program, share the work with your team and keep every registration in one place.'
</i18n>

<i18n lang="yaml" locale="de">
dark_mode: 'Dunkelmodus'
light_mode: 'Hellmodus'
brand:
  headline: 'Anmeldungen für Camps, Seminare und Workshops.'
  tagline: 'Plane das Programm, teile die Arbeit mit deinem Team und behalte alle Anmeldungen an einem Ort.'
</i18n>

<i18n lang="yaml" locale="fr">
dark_mode: 'Mode sombre'
light_mode: 'Mode clair'
brand:
  headline: 'Les inscriptions pour camps, séminaires et ateliers.'
  tagline: 'Planifiez le programme, partagez le travail avec votre équipe et gardez toutes les inscriptions au même endroit.'
</i18n>

<i18n lang="yaml" locale="pl">
dark_mode: 'Tryb ciemny'
light_mode: 'Tryb jasny'
brand:
  headline: 'Zgłoszenia na obozy, seminaria i warsztaty.'
  tagline: 'Zaplanuj program, podziel się pracą z zespołem i trzymaj wszystkie zgłoszenia w jednym miejscu.'
</i18n>

<i18n lang="yaml" locale="cs">
dark_mode: 'Tmavý režim'
light_mode: 'Světlý režim'
brand:
  headline: 'Přihlášky na tábory, semináře a workshopy.'
  tagline: 'Naplánujte program, rozdělte práci v týmu a mějte všechny přihlášky na jednom místě.'
</i18n>
