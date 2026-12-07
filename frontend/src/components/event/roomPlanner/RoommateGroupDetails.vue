<template>
  <q-list
    v-if="links"
    class="group-details"
  >
    <q-item class="group-details__header">
      <q-item-section avatar>
        <span
          class="group-letter"
          :class="`group-letter--${links.state}`"
        >
          {{ links.group.letter }}
        </span>
      </q-item-section>
      <q-item-section>
        <q-item-label class="text-weight-medium">
          {{ t('title', { letter: links.group.letter }) }}
        </q-item-label>
        <q-item-label caption>
          {{ t(`state.${links.state}`) }}
        </q-item-label>
      </q-item-section>
    </q-item>

    <q-separator />

    <q-item-label header>
      {{ t('linkedWith') }}
    </q-item-label>
    <q-item
      v-for="partner in links.partners"
      :key="partner.person.id"
      v-close-popup
      clickable
      @click="context!.focusPerson(partner.person.id)"
    >
      <q-item-section avatar>
        <q-icon
          :name="LINK_ICONS[partner.state]"
          :color="LINK_COLORS[partner.state]"
        />
      </q-item-section>
      <q-item-section>
        <q-item-label class="ellipsis">
          {{ partner.person.name }}
        </q-item-label>
        <q-item-label
          caption
          class="ellipsis"
        >
          {{ roomOf(partner.person) }} · {{ origin(partner) }}
        </q-item-label>
      </q-item-section>
    </q-item>

    <template v-if="!compact && others.length > 0">
      <q-item-label header>
        {{ t('others', { letter: links.group.letter }) }}
      </q-item-label>
      <q-item
        v-for="member in others"
        :key="member.id"
        v-close-popup
        clickable
        class="group-details__other"
        @click="context!.focusPerson(member.id)"
      >
        <q-item-section avatar>
          <q-icon
            name="more_horiz"
            color="on-surface-variant"
          />
        </q-item-section>
        <q-item-section>
          <q-item-label class="ellipsis">
            {{ member.name }}
          </q-item-label>
          <q-item-label
            caption
            class="ellipsis"
          >
            {{ roomOf(member) }}
          </q-item-label>
        </q-item-section>
      </q-item>
    </template>

    <q-separator spaced />

    <q-item
      v-if="!compact"
      v-close-popup
      clickable
      @click="context!.toggleHighlight(person.id)"
    >
      <q-item-section avatar>
        <q-icon :name="active ? 'filter_alt_off' : 'filter_center_focus'" />
      </q-item-section>
      <q-item-section>
        {{ active ? t('action.unhighlight') : t('action.highlight') }}
      </q-item-section>
    </q-item>
    <q-item
      v-if="can('event.rooms.beds.edit')"
      v-close-popup
      clickable
      @click="context!.editWishes(person.id)"
    >
      <q-item-section avatar>
        <q-icon name="edit" />
      </q-item-section>
      <q-item-section>
        {{ t('action.edit', { name: person.name }) }}
      </q-item-section>
    </q-item>
  </q-list>
</template>

<script lang="ts" setup>
import { computed, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Roommate } from '@/types/Room';
import { usePermissions } from '@/composables/permissions';
import {
  ROOMMATE_WISHES,
  type LinkState,
  type Partner,
  type PersonLinks,
} from '@/components/event/roomPlanner/roommateWishes';

const { person, compact = false } = defineProps<{
  person: Roommate;
  /** Only the person's own links: for inside the bed picker. */
  compact?: boolean;
}>();

const { t } = useI18n();
const { can } = usePermissions();
const context = inject(ROOMMATE_WISHES, undefined);

const LINK_ICONS: Record<LinkState, string> = {
  together: 'check_circle',
  pending: 'schedule',
  split: 'warning',
};
const LINK_COLORS: Record<LinkState, string> = {
  together: 'primary',
  pending: 'on-surface-variant',
  split: 'warning',
};

const links = computed<PersonLinks | undefined>(() =>
  context?.wishes.value.linksOf(person.id),
);

const active = computed<boolean>(
  () => context?.highlighted.value === person.id,
);

// The rest of the group, linked only through the partners.
const others = computed<Roommate[]>(() => {
  const direct = new Set(links.value?.partners.map((p) => p.person.id));
  return (links.value?.group.members ?? []).filter(
    (member) => member.id !== person.id && !direct.has(member.id),
  );
});

function roomOf(member: Roommate): string {
  return context!.roomNameOf(member.id) ?? t('noBed');
}

function origin({ person: partner, link }: Partner): string {
  if (link === 'mutual') {
    return t('mutual');
  }
  return t('wishOf', {
    name: link === 'wishes' ? person.name : partner.name,
  });
}
</script>

<style scoped>
.group-details__header {
  padding-top: 12px;
  padding-bottom: 12px;
}

.group-details__other {
  color: var(--md3-on-surface-variant);
}

.group-letter {
  display: inline-flex;
  align-items: center;
  justify-content: center;

  min-width: 36px;
  height: 36px;
  padding: 0 6px;
  border: 1.5px solid transparent;
  border-radius: 12px;

  font-size: 15px;
  font-weight: 700;
}

.group-letter--together {
  background: var(--md3-primary);
  color: var(--md3-on-primary);
}

.group-letter--split {
  border-color: var(--md3-warning);

  color: var(--md3-warning);
}

.group-letter--pending {
  border-color: var(--md3-outline);

  color: var(--md3-on-surface-variant);
}
</style>

<i18n lang="yaml" locale="en">
title: 'Group {letter}'
state:
  together: 'In one room with everyone linked'
  pending: 'Not everyone linked has a bed yet'
  split: 'Someone linked is in another room'
linkedWith: 'Linked with'
others: 'Also in group {letter}'
noBed: 'No bed yet'
mutual: 'Mutual wish'
wishOf: "{name}'s wish"
action:
  highlight: 'Highlight group'
  unhighlight: 'Remove highlight'
  edit: 'Edit wishes of {name}'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Gruppe {letter}'
state:
  together: 'Mit allen Verbundenen in einem Zimmer'
  pending: 'Noch nicht alle Verbundenen haben ein Bett'
  split: 'Jemand Verbundenes ist in einem anderen Zimmer'
linkedWith: 'Verbunden mit'
others: 'Auch in Gruppe {letter}'
noBed: 'Noch kein Bett'
mutual: 'Gegenseitiger Wunsch'
wishOf: 'Wunsch von {name}'
action:
  highlight: 'Gruppe hervorheben'
  unhighlight: 'Hervorhebung entfernen'
  edit: 'Wünsche von {name} bearbeiten'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Groupe {letter}'
state:
  together: 'Dans une chambre avec toutes les personnes liées'
  pending: "Toutes les personnes liées n'ont pas encore de lit"
  split: 'Une personne liée est dans une autre chambre'
linkedWith: 'Lié à'
others: 'Aussi dans le groupe {letter}'
noBed: 'Pas encore de lit'
mutual: 'Souhait réciproque'
wishOf: 'Souhait de {name}'
action:
  highlight: 'Mettre le groupe en évidence'
  unhighlight: 'Retirer la mise en évidence'
  edit: 'Modifier les souhaits de {name}'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Grupa {letter}'
state:
  together: 'W jednym pokoju ze wszystkimi powiązanymi'
  pending: 'Nie wszyscy powiązani mają jeszcze łóżko'
  split: 'Ktoś powiązany jest w innym pokoju'
linkedWith: 'Powiązani'
others: 'Także w grupie {letter}'
noBed: 'Jeszcze bez łóżka'
mutual: 'Wzajemne życzenie'
wishOf: 'Życzenie: {name}'
action:
  highlight: 'Wyróżnij grupę'
  unhighlight: 'Usuń wyróżnienie'
  edit: 'Edytuj życzenia: {name}'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Skupina {letter}'
state:
  together: 'V jednom pokoji se všemi propojenými'
  pending: 'Ještě ne všichni propojení mají lůžko'
  split: 'Někdo propojený je v jiném pokoji'
linkedWith: 'Propojeno s'
others: 'Také ve skupině {letter}'
noBed: 'Zatím bez lůžka'
mutual: 'Vzájemné přání'
wishOf: 'Přání: {name}'
action:
  highlight: 'Zvýraznit skupinu'
  unhighlight: 'Zrušit zvýraznění'
  edit: 'Upravit přání: {name}'
</i18n>
