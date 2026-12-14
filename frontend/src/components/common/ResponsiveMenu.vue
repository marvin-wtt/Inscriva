<template>
  <!-- An overflow menu: a dropdown on larger screens, a bottom sheet of
       actions on phones, where a small menu is hard to hit. -->
  <q-btn
    :icon
    :aria-label="label"
    :size
    flat
    round
    v-bind="$attrs"
    @click.stop="useSheet && (sheetOpen = true)"
  >
    <q-menu
      v-if="!useSheet"
      auto-close
    >
      <q-list style="min-width: 220px">
        <q-item
          v-for="item in shown"
          :key="item.label"
          :disable="item.disable"
          clickable
          @click="item.onClick"
        >
          <q-item-section avatar>
            <q-icon
              :name="item.icon"
              :color="item.color"
            />
          </q-item-section>
          <q-item-section :class="item.color ? `text-${item.color}` : ''">
            {{ item.label }}
          </q-item-section>
        </q-item>
      </q-list>
      <!-- Items of its own, for a list that is more than icon and label. -->
      <slot />
    </q-menu>
  </q-btn>

  <bottom-sheet
    v-if="useSheet"
    v-model="sheetOpen"
    no-padding
  >
    <div
      v-if="title"
      class="text-subtitle1 text-weight-medium q-px-md q-pb-sm ellipsis"
    >
      {{ title }}
    </div>
    <q-list class="q-pb-md">
      <q-item
        v-for="item in shown"
        :key="item.label"
        :disable="item.disable"
        clickable
        class="sheet-item"
        @click="run(item)"
      >
        <q-item-section avatar>
          <q-icon
            :name="item.icon"
            :color="item.color"
          />
        </q-item-section>
        <q-item-section :class="item.color ? `text-${item.color}` : ''">
          {{ item.label }}
        </q-item-section>
      </q-item>
    </q-list>
    <!-- Closes on a tap of one of its items, as the dropdown does. -->
    <div
      v-if="$slots.default"
      class="sheet-slot q-pb-md"
      @click="closeOnItem"
    >
      <slot />
    </div>
  </bottom-sheet>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useQuasar } from 'quasar';
import BottomSheet from '@/components/BottomSheet.vue';

import type { ResponsiveMenuItem } from '@/types/menu';

// Re-exported for the components that import it from here.
export type { ResponsiveMenuItem };

defineOptions({ inheritAttrs: false });

const {
  items = [],
  label,
  title = undefined,
  icon = 'more_vert',
  size = undefined,
} = defineProps<{
  /** Its actions; the default slot can hold items of its own instead. */
  items?: ResponsiveMenuItem[];
  /** The button's accessible name. */
  label: string;
  /** Heads the sheet, naming what the actions apply to. */
  title?: string | undefined;
  icon?: string;
  size?: string | undefined;
}>();

const quasar = useQuasar();
const sheetOpen = ref(false);

const useSheet = computed(() => quasar.screen.xs);
const shown = computed(() => items.filter((item) => !item.hidden));

// A disabled item does nothing, so it keeps the sheet open too.
function closeOnItem(event: MouseEvent) {
  const item = (event.target as HTMLElement | null)?.closest('.q-item');
  if (item && !item.classList.contains('disabled')) {
    sheetOpen.value = false;
  }
}

function run(item: ResponsiveMenuItem) {
  sheetOpen.value = false;
  item.onClick();
}
</script>

<style scoped>
.sheet-item,
.sheet-slot :deep(.q-item) {
  min-height: 56px;
}
</style>
