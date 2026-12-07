<template>
  <span
    v-if="links"
    class="group-letter"
    :class="[`group-letter--${links.state}`, `group-letter--${size}`]"
  >
    {{ links.group.letter }}
  </span>
</template>

<script lang="ts" setup>
import { computed, inject } from 'vue';
import type { Roommate } from '@/types/Room';
import {
  ROOMMATE_WISHES,
  type PersonLinks,
} from '@/components/event/roomPlanner/roommateWishes';

// The person's group letter, styled by where their own links stand.
const { person, size = 'medium' } = defineProps<{
  person: Roommate;
  size?: 'small' | 'medium' | 'large';
}>();

const context = inject(ROOMMATE_WISHES, undefined);

const links = computed<PersonLinks | undefined>(() =>
  context?.wishes.value.linksOf(person.id),
);
</script>

<style scoped>
.group-letter {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

  border: 1.5px solid transparent;

  font-weight: 700;
  line-height: 1;
}

.group-letter--small {
  min-width: 17px;
  height: 17px;
  padding: 0 3px;
  border-radius: 6px;

  font-size: 10px;
}

.group-letter--medium {
  min-width: 20px;
  height: 20px;
  padding: 0 4px;
  border-radius: 6px;

  font-size: 11px;
}

.group-letter--large {
  min-width: 36px;
  height: 36px;
  padding: 0 6px;
  border-radius: 12px;

  font-size: 15px;
}

.group-letter--together {
  background: var(--md3-primary);
  color: var(--md3-on-primary);
}

.group-letter--split {
  border-color: var(--md3-warning);

  background: var(--md3-surface-container);
  color: var(--md3-warning);
}

.group-letter--pending {
  border-color: var(--md3-outline);

  background: var(--md3-surface-container);
  color: var(--md3-on-surface-variant);
}
</style>
