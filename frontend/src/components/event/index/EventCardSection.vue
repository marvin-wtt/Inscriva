<template>
  <section class="results-section">
    <div class="results-section__header row items-center no-wrap q-gutter-x-sm">
      <q-icon
        v-if="icon"
        :name="icon"
        size="20px"
        class="results-section__icon"
      />
      <div class="text-subtitle1 text-weight-medium">
        {{ header }}
      </div>
      <q-badge
        rounded
        class="results-section__count"
        :label="events.length"
      />
    </div>

    <div class="results-grid">
      <event-management-card
        v-for="event in events"
        :key="event.id"
        :event
      />
    </div>
  </section>
</template>

<script lang="ts" setup>
import EventManagementCard from '@/components/event/index/EventManagementCard.vue';
import type { Event } from '@inscriva/common/entities';

const {
  events,
  header,
  icon = '',
} = defineProps<{
  events: Event[];
  header: string;
  icon?: string;
}>();
</script>

<style scoped>
.results-section {
  margin-top: 28px;
}

.results-section__header {
  min-width: 0;
}

.results-section__icon {
  color: var(--md3-on-surface-variant);
}

.results-section__count {
  min-width: 20px;
  padding: 2px 8px;
  justify-content: center;

  background: var(--md3-surface-container-high);
  color: var(--md3-on-surface-variant);

  font-size: 12px;
  font-weight: 600;
}

.results-grid {
  display: grid;
  /* Matches the page's skeleton grid; wide enough for a two-line title. */
  grid-template-columns: repeat(auto-fill, minmax(min(340px, 100%), 1fr));
  gap: 16px;
  align-items: stretch;

  margin-top: 16px;
}
</style>
