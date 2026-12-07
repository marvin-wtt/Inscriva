<template>
  <button
    v-if="status"
    type="button"
    class="wish-badge"
    :class="{ 'wish-badge--active': active }"
    :aria-label="t('label', { name: person.name })"
    :aria-pressed="active"
    @click.stop="context!.toggleHighlight(person.id)"
    @keyup.enter.stop
  >
    <q-icon
      :name="ICONS[status.state]"
      :color="COLORS[status.state]"
      size="16px"
    />
    <span
      v-if="status.total > 1"
      class="wish-badge__count"
    >
      {{ status.met }}/{{ status.total }}
    </span>

    <q-tooltip class="wish-badge__tooltip">
      <div
        v-for="wish in wishes.wishesOf(person.id)"
        :key="wish.to.id"
      >
        {{ describe(wish) }}
      </div>
      <div
        v-if="wishedBy.length > 0"
        class="wish-badge__wished-by"
      >
        {{ t('wishedBy', { names: wishedBy.join(', ') }) }}
      </div>
    </q-tooltip>
  </button>
</template>

<script lang="ts" setup>
import { computed, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Roommate } from '@/types/Room';
import {
  ROOMMATE_WISHES,
  type RoommateWishes,
  type Wish,
  type WishState,
} from '@/components/event/roomPlanner/roommateWishes';

// Shape and color both change, so the state never depends on color alone.
const ICONS: Record<WishState, string> = {
  met: 'favorite',
  pending: 'favorite_border',
  unmet: 'favorite_border',
  impossible: 'heart_broken',
};
const COLORS: Record<WishState, string> = {
  met: 'positive',
  pending: 'on-surface-variant',
  unmet: 'warning',
  impossible: 'error',
};

const { person } = defineProps<{
  person: Roommate;
}>();

const { t } = useI18n();
const context = inject(ROOMMATE_WISHES, undefined);

const wishes = computed<RoommateWishes>(() => context!.wishes.value);

const status = computed(() =>
  context ? wishes.value.statusOf(person.id) : undefined,
);

const active = computed<boolean>(
  () => context?.highlighted.value === person.id,
);

const wishedBy = computed<string[]>(() =>
  wishes.value.wishedBy(person.id).map((wish) => wish.from.name),
);

function describe(wish: Wish): string {
  const name = wish.to.name;
  const room = context!.roomNameOf(wish.to.id);
  const text =
    wish.state === 'met' || wish.state === 'impossible'
      ? t(`state.${wish.state}`, { name })
      : room === undefined
        ? t('state.noBed', { name })
        : t('state.inRoom', { name, room });

  return wish.mutual ? `${text} · ${t('mutual')}` : text;
}
</script>

<style scoped>
.wish-badge {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 2px;

  min-height: 24px;
  padding: 0 4px;
  border: 1px solid transparent;
  border-radius: 12px;

  background: transparent;
  color: var(--md3-on-surface-variant);

  font: inherit;
  font-size: 11px;
  font-variant-numeric: tabular-nums;

  cursor: pointer;
}

.wish-badge:hover,
.wish-badge:focus-visible {
  background: var(--md3-surface-container-highest);
}

.wish-badge--active {
  border-color: var(--md3-primary);
}

.wish-badge__wished-by {
  margin-top: 4px;

  opacity: 0.8;
}
</style>

<i18n lang="yaml" locale="en">
label: 'Roommate wishes of {name}'
mutual: 'mutual'
wishedBy: 'Wished by {names}'
state:
  met: '{name}: same room'
  noBed: '{name}: no bed yet'
  inRoom: '{name}: in {room}'
  impossible: '{name}: cannot share a room (gender or role)'
</i18n>

<i18n lang="yaml" locale="de">
label: 'Zimmerwünsche von {name}'
mutual: 'gegenseitig'
wishedBy: 'Gewünscht von {names}'
state:
  met: '{name}: gleiches Zimmer'
  noBed: '{name}: noch ohne Bett'
  inRoom: '{name}: in {room}'
  impossible: '{name}: kein gemeinsames Zimmer möglich (Geschlecht oder Rolle)'
</i18n>

<i18n lang="yaml" locale="fr">
label: 'Souhaits de chambre de {name}'
mutual: 'réciproque'
wishedBy: 'Souhaité par {names}'
state:
  met: '{name} : même chambre'
  noBed: '{name} : pas encore de lit'
  inRoom: '{name} : dans {room}'
  impossible: '{name} : chambre commune impossible (genre ou rôle)'
</i18n>

<i18n lang="yaml" locale="pl">
label: 'Życzenia dotyczące pokoju: {name}'
mutual: 'wzajemne'
wishedBy: 'Życzenie od: {names}'
state:
  met: '{name}: ten sam pokój'
  noBed: '{name}: jeszcze bez łóżka'
  inRoom: '{name}: w {room}'
  impossible: '{name}: wspólny pokój niemożliwy (płeć lub rola)'
</i18n>

<i18n lang="yaml" locale="cs">
label: 'Přání spolubydlících: {name}'
mutual: 'vzájemné'
wishedBy: 'Přeje si: {names}'
state:
  met: '{name}: stejný pokoj'
  noBed: '{name}: zatím bez lůžka'
  inRoom: '{name}: v pokoji {room}'
  impossible: '{name}: společný pokoj není možný (pohlaví nebo role)'
</i18n>
