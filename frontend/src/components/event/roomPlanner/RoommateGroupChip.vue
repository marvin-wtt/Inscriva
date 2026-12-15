<template>
  <button
    v-if="links"
    v-bind="$attrs"
    type="button"
    class="group-chip"
    :class="{ 'group-chip--active': active }"
    :aria-label="`${t('title', { letter: links.group.letter })}: ${t(`state.${links.state}`)}`"
    aria-haspopup="menu"
    @click.stop="sheetOpen = useSheet"
    @keyup.enter.stop
  >
    <roommate-group-letter
      :person
      :size
    />

    <q-menu
      v-if="!useSheet"
      anchor="bottom left"
      self="top left"
    >
      <roommate-group-details
        :person
        class="group-menu"
      />
    </q-menu>
  </button>

  <bottom-sheet
    v-if="links && useSheet"
    v-model="sheetOpen"
    no-padding
  >
    <roommate-group-details :person />
  </bottom-sheet>
</template>

<script lang="ts" setup>
import { computed, inject, ref } from 'vue';
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import type { Roommate } from '@/types/Room';
import BottomSheet from '@/components/BottomSheet.vue';
import RoommateGroupDetails from '@/components/event/roomPlanner/RoommateGroupDetails.vue';
import RoommateGroupLetter from '@/components/event/roomPlanner/RoommateGroupLetter.vue';
import {
  ROOMMATE_WISHES,
  type PersonLinks,
} from '@/components/event/roomPlanner/roommateWishes';

defineOptions({ inheritAttrs: false });

const { person, size = 'medium' } = defineProps<{
  person: Roommate;
  size?: 'small' | 'medium';
}>();

const quasar = useQuasar();
const { t } = useI18n();
const context = inject(ROOMMATE_WISHES, undefined);

const sheetOpen = ref(false);

// Same switch as the bed picker.
const useSheet = computed<boolean>(() => quasar.screen.xs);

const links = computed<PersonLinks | undefined>(() =>
  context?.wishes.value.linksOf(person.id),
);

const active = computed<boolean>(
  () => !!links.value && context?.highlighted.value === person.id,
);
</script>

<style scoped>
.group-chip {
  position: relative;

  display: inline-flex;
  flex-shrink: 0;

  padding: 0;
  border: none;
  border-radius: 6px;

  background: none;
  color: inherit;

  font: inherit;

  cursor: pointer;
}

/* The badge stays small; the area that takes the tap does not. */
.group-chip::before {
  content: '';

  position: absolute;
  top: 50%;
  left: 50%;

  width: 32px;
  height: 32px;

  transform: translate(-50%, -50%);
}

@media (pointer: coarse) {
  .group-chip::before {
    width: 40px;
    height: 40px;
  }
}

.group-chip--active {
  outline: 2px solid var(--md3-primary);
  outline-offset: 1px;
}

.group-menu {
  width: min(300px, calc(100vw - 32px));
  max-height: 440px;
  overflow-x: hidden;
  overflow-y: auto;
}
</style>

<i18n lang="yaml" locale="en">
title: 'Group {letter}'
state:
  together: 'In one room with everyone linked'
  pending: 'Not everyone linked has a bed yet'
  split: 'Someone linked is in another room'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Gruppe {letter}'
state:
  together: 'Mit allen Verbundenen in einem Zimmer'
  pending: 'Noch nicht alle Verbundenen haben ein Bett'
  split: 'Jemand Verbundenes ist in einem anderen Zimmer'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Groupe {letter}'
state:
  together: 'Dans une chambre avec toutes les personnes liées'
  pending: "Toutes les personnes liées n'ont pas encore de lit"
  split: 'Une personne liée est dans une autre chambre'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Grupa {letter}'
state:
  together: 'W jednym pokoju ze wszystkimi powiązanymi'
  pending: 'Nie wszyscy powiązani mają jeszcze łóżko'
  split: 'Ktoś powiązany jest w innym pokoju'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Skupina {letter}'
state:
  together: 'V jednom pokoji se všemi propojenými'
  pending: 'Ještě ne všichni propojení mají lůžko'
  split: 'Někdo propojený je v jiném pokoji'
</i18n>
