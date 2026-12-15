<template>
  <div class="dashboard-card-header">
    <div
      class="header-icon"
      :class="`header-icon--${tone}`"
    >
      <q-icon
        :name="icon"
        size="22px"
      />
    </div>
    <div class="header-text">
      <h2 class="header-title">{{ title }}</h2>
      <div
        v-if="$slots.caption || caption"
        class="header-caption"
      >
        <slot name="caption">{{ caption }}</slot>
      </div>
    </div>
    <div
      v-if="$slots.action"
      class="header-action"
    >
      <slot name="action" />
    </div>
    <div
      v-if="action"
      class="header-link"
    >
      <m-btn
        :label="action.label"
        :icon="action.icon"
        :disable="action.disable"
        :data-test="action.dataTest"
        primary
        tonal
        no-caps
        class="header-link--full"
        @click="emit('action')"
      />
      <m-btn
        :aria-label="action.label"
        :icon="action.icon"
        :disable="action.disable"
        :data-test="action.dataTest && `${action.dataTest}-compact`"
        primary
        tonal
        round
        class="header-link--compact"
        @click="emit('action')"
      >
        <q-tooltip>{{ action.label }}</q-tooltip>
      </m-btn>
    </div>
    <div
      v-if="link"
      class="header-link"
    >
      <m-btn
        :label="link.label"
        :to="link.to"
        icon-right="chevron_right"
        primary
        text
        no-caps
        class="header-link--full"
      />
      <m-btn
        :aria-label="link.label"
        :to="link.to"
        icon="chevron_right"
        primary
        text
        round
        class="header-link--compact"
      >
        <q-tooltip>{{ link.label }}</q-tooltip>
      </m-btn>
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { RouteLocationRaw } from 'vue-router';

// Shared heading row of the dashboard cards: tonal icon, title, caption and an
// optional action on the right. A `link` to the feature's page and an
// `action` stay on the title row, shrinking to an icon on narrow cards; the
// `action` slot is for anything else, and wraps below there.
const { tone = 'primary' } = defineProps<{
  icon: string;
  title: string;
  caption?: string | undefined;
  link?: { label: string; to: RouteLocationRaw } | undefined;
  action?:
    | { label: string; icon: string; disable?: boolean; dataTest?: string }
    | undefined;
  tone?: 'primary' | 'secondary' | 'tertiary' | 'warning' | 'positive';
}>();

const emit = defineEmits<{
  action: [];
}>();
</script>

<style scoped>
.dashboard-card-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  min-width: 0;
  container-type: inline-size;
}

.header-icon {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
}

.header-icon--primary {
  color: var(--md3-on-primary-container);
  background: var(--md3-primary-container);
}

.header-icon--secondary {
  color: var(--md3-on-secondary-container);
  background: var(--md3-secondary-container);
}

.header-icon--tertiary {
  color: var(--md3-on-tertiary-container);
  background: var(--md3-tertiary-container);
}

.header-icon--warning {
  color: var(--md3-on-warning-container);
  background: var(--md3-warning-container);
}

.header-icon--positive {
  color: var(--md3-on-positive-container);
  background: var(--md3-positive-container);
}

/* The action wraps below once the title would get too narrow. */
.header-text {
  flex: 1 1 160px;
  min-width: 0;
}

.header-title {
  margin: 0;
  color: var(--md3-on-surface);
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: 0;
}

.header-caption {
  color: var(--md3-on-surface-variant);
  font-size: 0.8125rem;
  line-height: 1.35;
}

.header-action,
.header-link {
  flex: 0 0 auto;
  margin-left: auto;
}

.header-link--compact {
  display: none;
}

/* On phones the action always sits under the title, aligned with it. */
@container (max-width: 400px) {
  .header-text {
    flex-basis: calc(100% - 52px);
  }

  /* Below the title even next to a link or action, which keep the top right. */
  .header-action {
    order: 1;
    flex-basis: calc(100% - 52px);
    margin-left: 52px;
  }

  /* The link keeps its place: the text takes what the icon button leaves. */
  .dashboard-card-header:has(> .header-link) > .header-text {
    flex-basis: 0;
  }

  .header-link {
    margin-right: -8px;
  }

  .header-link--full {
    display: none;
  }

  .header-link--compact {
    display: inline-flex;
  }
}
</style>
