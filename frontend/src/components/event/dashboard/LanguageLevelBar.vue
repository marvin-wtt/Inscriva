<template>
  <!-- Strongest level first, so those speaking the language well read as one
       block from the left edge. -->
  <div class="level-bar">
    <div
      v-for="segment in strongestFirst"
      :key="segment.level"
      class="level-segment"
      :class="`level-segment--${segment.level}`"
      :style="{ flexGrow: segment.count }"
    >
      <q-tooltip
        >{{ name }} · {{ segment.label }}: {{ segment.count }}</q-tooltip
      >
    </div>
  </div>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import type { LanguageLevelSegment } from '@/composables/languageSkills';

const { name, segments } = defineProps<{
  /** Names the bar in its tooltips. */
  name: string;
  /** Weakest first, as `statistics()` counts them. */
  segments: LanguageLevelSegment[];
}>();

const strongestFirst = computed(() => [...segments].reverse());
</script>

<style scoped>
/* Segments separated by a 2px gap, rounded at the ends. */
.level-bar {
  display: flex;
  gap: 2px;
  height: 10px;
  overflow: hidden;
  border-radius: 4px;
}

.level-segment {
  flex-basis: 0;
  min-width: 4px;
}

/* One hue, stronger with the level; none stays a visible neutral. */
.level-segment--none {
  background: var(--md3-outline-variant);
}

.level-segment--basic {
  background: color-mix(
    in srgb,
    var(--md3-primary) 35%,
    var(--md3-surface-container-high)
  );
}

.level-segment--good {
  background: color-mix(
    in srgb,
    var(--md3-primary) 60%,
    var(--md3-surface-container-high)
  );
}

.level-segment--fluent {
  background: color-mix(
    in srgb,
    var(--md3-primary) 80%,
    var(--md3-surface-container-high)
  );
}

.level-segment--native {
  background: var(--md3-primary);
}
</style>
