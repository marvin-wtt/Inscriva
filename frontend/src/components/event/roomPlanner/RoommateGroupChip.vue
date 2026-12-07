<template>
  <button
    v-if="group"
    type="button"
    class="group-chip"
    :class="[`group-chip--${group.state}`, { 'group-chip--active': active }]"
    :aria-label="t(`label.${group.state}`, { letter: group.letter })"
    :aria-pressed="active"
    @click.stop="context!.toggleHighlight(person.id)"
    @keyup.enter.stop
  >
    {{ group.letter }}

    <q-tooltip>
      <div class="text-weight-medium">
        {{ t(`label.${group.state}`, { letter: group.letter }) }}
      </div>
      <div
        v-for="member in group.members"
        :key="member.id"
      >
        {{ member.name }} ·
        {{ context!.roomNameOf(member.id) ?? t('noBed') }}
      </div>
    </q-tooltip>
  </button>

  <span
    v-else-if="reserve"
    class="group-chip group-chip--none"
    aria-hidden="true"
  />
</template>

<script lang="ts" setup>
import { computed, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Roommate } from '@/types/Room';
import {
  ROOMMATE_WISHES,
  type WishGroup,
} from '@/components/event/roomPlanner/roommateWishes';

const { person, reserve = false } = defineProps<{
  person: Roommate;
  /** Keeps the space when the person is in no group, so rows line up. */
  reserve?: boolean;
}>();

const { t } = useI18n();
const context = inject(ROOMMATE_WISHES, undefined);

const group = computed<WishGroup | undefined>(() =>
  context?.wishes.value.groupInfo(person.id),
);

const active = computed<boolean>(
  () => !!group.value && context?.highlighted.value === person.id,
);
</script>

<style scoped>
.group-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

  min-width: 20px;
  height: 20px;
  padding: 0 4px;
  border: 1.5px solid transparent;
  border-radius: 6px;

  background: transparent;
  color: inherit;

  font: inherit;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;

  cursor: pointer;
}

.group-chip--together {
  background: var(--md3-primary);
  color: var(--md3-on-primary);
}

.group-chip--split {
  border-color: var(--md3-warning);

  color: var(--md3-warning);
}

.group-chip--pending {
  border-color: var(--md3-outline);

  color: var(--md3-on-surface-variant);
}

.group-chip--active {
  outline: 2px solid var(--md3-primary);
  outline-offset: 1px;
}

.group-chip--none {
  cursor: default;
}
</style>

<i18n lang="yaml" locale="en">
label:
  together: 'Group {letter}: all in one room'
  pending: 'Group {letter}: not everyone has a bed yet'
  split: 'Group {letter}: split over several rooms'
noBed: 'no bed yet'
</i18n>

<i18n lang="yaml" locale="de">
label:
  together: 'Gruppe {letter}: alle in einem Zimmer'
  pending: 'Gruppe {letter}: noch nicht alle haben ein Bett'
  split: 'Gruppe {letter}: auf mehrere Zimmer verteilt'
noBed: 'noch kein Bett'
</i18n>

<i18n lang="yaml" locale="fr">
label:
  together: 'Groupe {letter} : tous dans une chambre'
  pending: "Groupe {letter} : tout le monde n'a pas encore de lit"
  split: 'Groupe {letter} : réparti sur plusieurs chambres'
noBed: 'pas encore de lit'
</i18n>

<i18n lang="yaml" locale="pl">
label:
  together: 'Grupa {letter}: wszyscy w jednym pokoju'
  pending: 'Grupa {letter}: nie wszyscy mają jeszcze łóżko'
  split: 'Grupa {letter}: rozdzielona na kilka pokoi'
noBed: 'jeszcze bez łóżka'
</i18n>

<i18n lang="yaml" locale="cs">
label:
  together: 'Skupina {letter}: všichni v jednom pokoji'
  pending: 'Skupina {letter}: ještě ne všichni mají lůžko'
  split: 'Skupina {letter}: rozdělená do více pokojů'
noBed: 'zatím bez lůžka'
</i18n>
