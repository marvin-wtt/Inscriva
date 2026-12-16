<template>
  <!-- One setting: what it is and its current value. Clickable rows open
       their editor and show a chevron unless `side` replaces it. -->
  <q-item
    :clickable="clickable || !!to"
    :to
    :disable
    class="settings-row"
    @click="emit('click')"
  >
    <q-item-section avatar>
      <q-icon
        :name="icon"
        :color="danger ? 'error' : accent ? 'primary' : 'on-surface-variant'"
      />
    </q-item-section>

    <q-item-section>
      <q-item-label
        :class="{ 'text-error': danger, 'text-primary': accent }"
        class="text-body1"
      >
        {{ label }}
      </q-item-label>
      <q-item-label
        v-if="caption"
        caption
        class="settings-row__caption"
      >
        {{ caption }}
      </q-item-label>
      <slot name="caption" />
    </q-item-section>

    <q-item-section
      v-if="$slots.side || ((clickable || to) && !accent)"
      side
    >
      <slot name="side">
        <q-icon
          name="chevron_right"
          color="on-surface-variant"
        />
      </slot>
    </q-item-section>
  </q-item>
</template>

<script lang="ts" setup>
import type { RouteLocationRaw } from 'vue-router';

defineProps<{
  icon: string;
  label: string;
  caption?: string | undefined;
  clickable?: boolean;
  to?: RouteLocationRaw | undefined;
  disable?: boolean;
  /** An action row, e.g. "Add a passkey", rather than a setting. */
  accent?: boolean;
  danger?: boolean;
}>();

const emit = defineEmits<{
  click: [];
}>();
</script>

<style scoped>
.settings-row {
  min-height: 64px;
  padding: 12px 20px;
}

.settings-row__caption {
  overflow-wrap: anywhere;
}
</style>
