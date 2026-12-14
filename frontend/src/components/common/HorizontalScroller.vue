<template>
  <!-- A row too wide for its space: it scrolls sideways, and an edge with
       more beyond it fades out. With `arrows`, devices without touch, which
       can't swipe it, also get buttons on those edges. -->
  <div class="horizontal-scroller">
    <div
      ref="viewport"
      class="scroller-viewport"
      :class="{
        'scroller-viewport--fade-start': canScrollStart,
        'scroller-viewport--fade-end': canScrollEnd,
      }"
      @scroll.passive="measure"
    >
      <!-- Watched for size: chips load late, a grid reflows. As wide as its
           content needs, at least the row: a grid fills it and wraps its
           cells before it scrolls. -->
      <div
        ref="content"
        class="scroller-content"
      >
        <slot />
      </div>
    </div>

    <template v-if="showArrows">
      <q-btn
        v-show="canScrollStart"
        class="scroller-arrow scroller-arrow--start"
        icon="chevron_left"
        size="sm"
        flat
        round
        dense
        :aria-label="t('previous')"
        @click="scrollByPage(-1)"
      />
      <q-btn
        v-show="canScrollEnd"
        class="scroller-arrow scroller-arrow--end"
        icon="chevron_right"
        size="sm"
        flat
        round
        dense
        :aria-label="t('next')"
        @click="scrollByPage(1)"
      />
    </template>
  </div>
</template>

<script lang="ts" setup>
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';

const { arrows = false } = defineProps<{
  /** Buttons on the edges with more, where the device can't swipe. */
  arrows?: boolean;
}>();

const quasar = useQuasar();
const { t } = useI18n();

const viewport = useTemplateRef<HTMLElement>('viewport');
const content = useTemplateRef<HTMLElement>('content');
const canScrollStart = ref<boolean>(false);
const canScrollEnd = ref<boolean>(false);

const showArrows = computed<boolean>(
  () => arrows && !quasar.platform.has.touch,
);

// A pixel of slack: fractional scroll positions never quite reach the end.
function measure(): void {
  const element = viewport.value;
  if (!element) {
    return;
  }

  canScrollStart.value = element.scrollLeft > 1;
  canScrollEnd.value =
    element.scrollLeft + element.clientWidth < element.scrollWidth - 1;
}

function scrollByPage(direction: 1 | -1): void {
  const element = viewport.value;
  element?.scrollBy({
    left: direction * element.clientWidth * 0.7,
    behavior: 'smooth',
  });
}

/**
 * Brings a child into view, centred where there is room. Only this row
 * scrolls: `scrollIntoView` would move the page or dialog around it too.
 */
function reveal(child: HTMLElement, behavior: ScrollBehavior = 'smooth'): void {
  const element = viewport.value;
  if (!element) {
    return;
  }

  element.scrollTo({
    left: child.offsetLeft - (element.clientWidth - child.offsetWidth) / 2,
    behavior,
  });
}

// The space and the content both change: chips load, a dialog resizes.
let observer: ResizeObserver | null = null;

onMounted(() => {
  observer = new ResizeObserver(measure);
  for (const element of [viewport.value, content.value]) {
    if (element) {
      observer.observe(element);
    }
  }
  measure();
});

onBeforeUnmount(() => observer?.disconnect());

defineExpose({ reveal });
</script>

<style scoped lang="scss">
.horizontal-scroller {
  position: relative;
  min-width: 0;
}

.scroller-viewport {
  --fade-start: 0px;
  --fade-end: 0px;

  // Positions the children for `reveal`'s offsetLeft.
  position: relative;
  overflow-x: auto;
  scrollbar-width: none;
  // Fades the content itself, so it works on any surface in both themes.
  mask-image: linear-gradient(
    to right,
    transparent 0,
    #000 var(--fade-start),
    #000 calc(100% - var(--fade-end)),
    transparent 100%
  );

  &::-webkit-scrollbar {
    display: none;
  }
}

.scroller-content {
  width: fit-content;
  min-width: 100%;
}

.scroller-viewport--fade-start {
  --fade-start: 32px;
}

.scroller-viewport--fade-end {
  --fade-end: 32px;
}

.scroller-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  background: var(--md3-surface-container-high);
  color: var(--md3-on-surface-variant);
}

.scroller-arrow--start {
  left: 0;
}

.scroller-arrow--end {
  right: 0;
}
</style>

<i18n lang="yaml" locale="en">
previous: 'Scroll left'
next: 'Scroll right'
</i18n>

<i18n lang="yaml" locale="de">
previous: 'Nach links scrollen'
next: 'Nach rechts scrollen'
</i18n>

<i18n lang="yaml" locale="fr">
previous: 'Défiler vers la gauche'
next: 'Défiler vers la droite'
</i18n>

<i18n lang="yaml" locale="pl">
previous: 'Przewiń w lewo'
next: 'Przewiń w prawo'
</i18n>

<i18n lang="yaml" locale="cs">
previous: 'Posunout doleva'
next: 'Posunout doprava'
</i18n>
