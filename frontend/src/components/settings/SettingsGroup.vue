<template>
  <!-- A titled list of settings rows on one surface. -->
  <section class="settings-group">
    <header
      v-if="title"
      class="settings-group__header"
    >
      <h2
        class="text-subtitle1 text-weight-medium q-my-none"
        :class="danger ? 'text-error' : 'text-on-surface'"
      >
        {{ title }}
      </h2>
      <div
        v-if="description"
        class="text-body2 text-on-surface-variant q-mt-xs"
      >
        {{ description }}
      </div>
    </header>

    <q-list
      class="settings-group__list rounded-xl"
      :class="{ 'settings-group__list--danger': danger }"
    >
      <slot />
    </q-list>
  </section>
</template>

<script lang="ts" setup>
defineProps<{
  title?: string | undefined;
  description?: string | undefined;
  /** Irreversible actions: an error-tinted surface and outline. */
  danger?: boolean;
}>();
</script>

<style lang="scss" scoped>
.settings-group__header {
  padding: 0 4px 8px;
}

.settings-group__list {
  overflow: hidden;
  background-color: var(--md3-surface-container);

  // Lines between rows start at the text, not under the icon.
  > :deep(.q-item + .q-item)::before {
    content: '';
    position: absolute;
    top: 0;
    right: 0;
    left: 72px;
    border-top: 1px solid var(--md3-outline-variant);
  }

  &--danger {
    background-color: color-mix(
      in srgb,
      var(--md3-error) 6%,
      var(--md3-surface-container)
    );
    outline: 1px solid color-mix(in srgb, var(--md3-error) 45%, transparent);
    outline-offset: -1px;
  }
}
</style>
