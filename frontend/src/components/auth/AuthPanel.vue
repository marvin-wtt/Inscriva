<template>
  <!-- The layout sizes the page, not Quasar's viewport min-height -->
  <q-page
    class="auth-page"
    :style-fn="() => ({})"
  >
    <q-form
      v-bind="$attrs"
      class="auth-panel"
    >
      <router-link
        v-if="back"
        :to="back"
        class="auth-panel__back row items-center no-wrap text-primary"
      >
        <q-icon
          name="arrow_back"
          size="20px"
          class="q-mr-sm"
        />
        {{ t('back') }}
      </router-link>

      <div
        v-if="icon"
        class="auth-panel__badge rounded-lg bg-primary-container text-on-primary-container"
      >
        <q-icon
          :name="icon"
          size="32px"
        />
      </div>

      <header class="auth-panel__header">
        <h1 class="auth-panel__title">{{ title }}</h1>
        <p
          v-if="description || $slots.description"
          class="auth-panel__description text-on-surface-variant"
        >
          <slot name="description">{{ description }}</slot>
        </p>
      </header>

      <div
        v-if="error"
        role="alert"
        class="auth-panel__error row no-wrap rounded-md bg-error-container text-on-error-container"
        data-test="error"
      >
        <q-icon
          name="error_outline"
          size="20px"
          class="q-mr-sm"
        />
        <span>{{ error }}</span>
      </div>

      <div
        v-if="$slots.default"
        class="auth-panel__body"
      >
        <slot />
      </div>

      <div
        v-if="$slots.actions"
        class="auth-panel__actions"
      >
        <slot name="actions" />
      </div>
    </q-form>
  </q-page>
</template>

<script lang="ts" setup>
import type { RouteLocationRaw } from 'vue-router';
import { useI18n } from 'vue-i18n';

defineOptions({ inheritAttrs: false });

const {
  title,
  description,
  icon,
  error = null,
  back,
} = defineProps<{
  title: string;
  description?: string | undefined;
  icon?: string | undefined;
  error?: string | null | undefined;
  /** Shows a "back to log in" link to this route. */
  back?: RouteLocationRaw | undefined;
}>();

const { t } = useI18n();
</script>

<style scoped>
.auth-page {
  display: flex;
  justify-content: center;
}

.auth-panel {
  display: flex;
  flex-direction: column;
  gap: 24px;
  width: 100%;
  max-width: 400px;
}

.auth-panel__back {
  align-self: flex-start;
  min-height: 48px;
  margin: -12px 0 -16px;
  font-weight: 700;
  text-decoration: none;
}

.auth-panel__badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
}

.auth-panel__header {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.auth-panel__title {
  margin: 0;
  font-size: 2rem;
  line-height: 2.5rem;
  font-weight: 800;
  letter-spacing: -0.4px;
}

.auth-panel__description {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.5rem;
}

.auth-panel__error {
  padding: 14px 16px;
  font-weight: 600;
  line-height: 1.25rem;
}

.auth-panel__body,
.auth-panel__actions {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.auth-panel__actions {
  gap: 12px;
}

/* Phones: the panel fills the screen, with the actions in thumb reach. */
@media (max-width: 599.98px) {
  .auth-panel {
    max-width: none;
  }

  .auth-panel__title {
    font-size: 1.75rem;
    line-height: 2.25rem;
  }

  .auth-panel__actions {
    margin-top: auto;
  }
}
</style>

<style>
/* For the pages' own content in the panel's slots */
.auth-panel .auth-link {
  color: var(--md3-primary);
  font-weight: 700;
  text-decoration: none;
}

.auth-panel .auth-link:hover,
.auth-panel .auth-link:focus-visible {
  text-decoration: underline;
}

.auth-panel .auth-divider {
  gap: 16px;
  font-size: 0.8125rem;
  font-weight: 600;
}

.auth-panel .auth-divider::before,
.auth-panel .auth-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--md3-outline-variant);
}
</style>

<i18n lang="yaml" locale="en">
back: 'Back to log in'
</i18n>

<i18n lang="yaml" locale="de">
back: 'Zurück zur Anmeldung'
</i18n>

<i18n lang="yaml" locale="fr">
back: 'Retour à la connexion'
</i18n>

<i18n lang="yaml" locale="pl">
back: 'Wróć do logowania'
</i18n>

<i18n lang="yaml" locale="cs">
back: 'Zpět na přihlášení'
</i18n>
