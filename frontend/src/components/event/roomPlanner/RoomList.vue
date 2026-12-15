<template>
  <q-card
    flat
    class="room-card"
  >
    <div class="room-card__header">
      <div class="room-card__name ellipsis">
        {{ to(name) }}
      </div>

      <q-icon
        v-if="genderIcon"
        :name="genderIcon"
        :class="`room-card__gender-icon--${roomGenderKey}`"
        class="room-card__meta-icon"
        size="18px"
      >
        <q-tooltip>{{ t(`gender.${roomGenderKey}`) }}</q-tooltip>
      </q-icon>

      <q-icon
        v-if="isParticipantRoom === false"
        name="supervisor_account"
        class="room-card__meta-icon"
        size="18px"
      >
        <q-tooltip>{{ t('staffRoom') }}</q-tooltip>
      </q-icon>

      <div
        class="room-card__occupancy"
        :class="{ 'room-card__occupancy--full': isFull }"
      >
        {{ occupiedCount }}/{{ room.beds.length }}
      </div>

      <q-btn
        v-if="editable || deletable"
        class="room-card__menu-btn"
        icon="more_vert"
        flat
        round
        dense
        :aria-label="t('menu.label')"
      >
        <q-menu
          anchor="bottom right"
          self="top right"
        >
          <q-list style="min-width: 140px">
            <q-item
              v-if="editable"
              v-close-popup
              clickable
              @click="editRoom"
            >
              <q-item-section avatar>
                <q-icon
                  name="edit"
                  size="20px"
                />
              </q-item-section>
              <q-item-section>
                {{ t('menu.edit') }}
              </q-item-section>
            </q-item>

            <q-item
              v-if="deletable"
              v-close-popup
              clickable
              class="room-card__menu-delete"
              @click="deleteRoom"
            >
              <q-item-section avatar>
                <q-icon
                  name="delete"
                  size="20px"
                />
              </q-item-section>
              <q-item-section>
                {{ t('menu.delete') }}
              </q-item-section>
            </q-item>
          </q-list>
        </q-menu>
      </q-btn>
    </div>

    <div class="room-card__beds">
      <room-list-item
        v-for="(_, index) in room.beds"
        :key="index"
        :model-value="room.beds[index]!.person"
        :options
        :hints
        :swap-options="swapOptionsFor(room.beds[index]!.person)"
        :assignable
        :position="index + 1"
        @update:model-value="(roommate) => onBedUpdate(index, roommate)"
        @swap="(option) => emit('swap', index, option)"
      />
    </div>
  </q-card>
</template>

<script lang="ts" setup>
import type { Translatable } from '@inscriva/common/entities';
import RoomListItem from '@/components/event/roomPlanner/RoomListItem.vue';
import { computed, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PlacedRoommate, Roommate, RoomWithRoommates } from '@/types/Room';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { ROOMMATE_WISHES } from '@/components/event/roomPlanner/roommateWishes';

const { t } = useI18n();
const { to } = useObjectTranslation();

const {
  room,
  name,
  people,
  placed = [],
  editable = false,
  deletable = false,
  assignable = false,
  skipGenderFilter = false,
  skipRoleFilter = false,
} = defineProps<{
  room: RoomWithRoommates;
  name: Translatable;
  people: Roommate[];
  /** Everyone with a bed, in any room. */
  placed?: PlacedRoommate[];
  editable?: boolean;
  deletable?: boolean;
  assignable?: boolean;
  skipGenderFilter?: boolean;
  skipRoleFilter?: boolean;
}>();

const emit = defineEmits<{
  (e: 'delete'): void;
  (e: 'edit'): void;
  (e: 'update', position: number, roommate: Roommate | null): void;
  (e: 'swap', position: number, option: PlacedRoommate): void;
}>();

const occupiedCount = computed<number>(() => {
  return room.beds.filter((bed) => !!bed.person).length;
});

const isFull = computed<boolean>(() => {
  return room.beds.length > 0 && occupiedCount.value === room.beds.length;
});

const roomGender = computed<string | undefined>(() => {
  // Assume gender by first person in room
  return room.beds.map((bed) => bed.person?.gender).find((gender) => !!gender);
});

const roomGenderKey = computed<'male' | 'female' | undefined>(() => {
  const gender = roomGender.value?.toLowerCase();

  if (gender === 'm' || gender === 'male') {
    return 'male';
  }

  if (gender === 'f' || gender === 'female') {
    return 'female';
  }

  return undefined;
});

const genderIcon = computed<string | undefined>(() => {
  return roomGenderKey.value;
});

const isParticipantRoom = computed<boolean | undefined>(() => {
  // Exclude all beds free
  if (room.beds.filter((value) => !!value.person).length === 0) {
    return undefined;
  }

  return room.beds.some((bed) => {
    const person = bed.person;

    return person?.participant;
  });
});

const options = computed<Roommate[]>(() => {
  const genderFilter = (roomMate: Roommate | null): boolean => {
    if (skipGenderFilter || roomGender.value === undefined) {
      return true;
    }

    return (
      roomMate?.gender !== undefined && roomMate?.gender === roomGender.value
    );
  };

  const roleFilter = (roomMate: Roommate | null): boolean => {
    if (skipRoleFilter || isParticipantRoom.value === undefined) {
      return true;
    }

    return (
      roomMate?.participant !== undefined &&
      roomMate.participant === isParticipantRoom.value
    );
  };

  return people.filter(genderFilter).filter(roleFilter);
});

const wishContext = inject(ROOMMATE_WISHES, undefined);

// Who has a wish linking them to someone already in the room.
const hints = computed<Map<string, string>>(() => {
  const wishes = wishContext?.wishes.value;
  const occupants = room.beds
    .map((bed) => bed.person)
    .filter((person) => person !== null);
  const result = new Map<string, string>();
  if (!wishes || occupants.length === 0) {
    return result;
  }
  // The swap list's candidates get the same captions.
  const candidates = [
    ...options.value,
    ...placed.filter((p) => p.roomId !== room.id).map((p) => p.person),
  ];
  for (const option of candidates) {
    const match = wishes.linkTo(option.id, occupants);
    if (match) {
      result.set(
        option.id,
        t(`hint.${match.link}`, { name: match.other.name }),
      );
    }
  }
  return result;
});

// Someone of the same gender and role keeps both rooms within their rules.
function swapOptionsFor(occupant: Roommate | null): PlacedRoommate[] {
  if (!occupant) {
    return [];
  }
  return placed.filter(
    ({ person, roomId }) =>
      roomId !== room.id &&
      (skipGenderFilter || person.gender === occupant.gender) &&
      (skipRoleFilter || person.participant === occupant.participant),
  );
}

function onBedUpdate(position: number, roomMate: Roommate | null) {
  emit('update', position, roomMate);
}

function editRoom(): void {
  emit('edit');
}

function deleteRoom(): void {
  emit('delete');
}
</script>

<style scoped>
.room-card {
  display: flex;
  flex-direction: column;

  border-radius: 16px;

  background: var(--md3-surface-container);
  color: var(--md3-on-surface);
}

.room-card__header {
  display: flex;
  align-items: center;
  gap: 8px;

  padding: 12px 8px 10px 16px;
}

.room-card__name {
  flex: 1;
  min-width: 0;

  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.01em;
}

.room-card__meta-icon {
  flex-shrink: 0;

  color: var(--md3-on-surface-variant);
}

.room-card__gender-icon--male {
  color: var(--md3-info);
}

.room-card__gender-icon--female {
  color: var(--md3-tertiary);
}

.room-card__occupancy {
  flex-shrink: 0;

  padding: 2px 8px;
  border-radius: 999px;

  background: var(--md3-surface-container-high);
  color: var(--md3-on-surface-variant);

  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.room-card__occupancy--full {
  background: var(--md3-primary-container);
  color: var(--md3-on-primary-container);
}

.room-card__menu-btn {
  flex-shrink: 0;

  color: var(--md3-on-surface-variant);
}

.room-card__menu-delete {
  color: var(--md3-error);
}

.room-card__beds {
  display: flex;
  flex-direction: column;
  gap: 4px;

  padding: 4px 12px 12px;
}
</style>

<i18n lang="yaml" locale="en">
hint:
  wishes: 'wishes {name}'
  wishedBy: 'wished by {name}'
  mutual: 'mutual with {name}'
menu:
  label: 'Room actions'
  edit: 'Edit'
  delete: 'Delete'
staffRoom: 'Staff room'
gender:
  male: 'Male room'
  female: 'Female room'
</i18n>

<i18n lang="yaml" locale="de">
hint:
  wishes: 'wünscht sich {name}'
  wishedBy: 'von {name} gewünscht'
  mutual: 'gegenseitig mit {name}'
menu:
  label: 'Zimmeraktionen'
  edit: 'Bearbeiten'
  delete: 'Löschen'
staffRoom: 'Zimmer für Betreuende'
gender:
  male: 'Jungenzimmer'
  female: 'Mädchenzimmer'
</i18n>

<i18n lang="yaml" locale="fr">
hint:
  wishes: 'souhaite {name}'
  wishedBy: 'souhaité par {name}'
  mutual: 'réciproque avec {name}'
menu:
  label: 'Actions de la chambre'
  edit: 'Modifier'
  delete: 'Supprimer'
staffRoom: 'Chambre des encadrants'
gender:
  male: 'Chambre des garçons'
  female: 'Chambre des filles'
</i18n>

<i18n lang="yaml" locale="pl">
hint:
  wishes: 'chce mieszkać z: {name}'
  wishedBy: 'życzenie od: {name}'
  mutual: 'wzajemnie z: {name}'
menu:
  label: 'Akcje pokoju'
  edit: 'Edytuj'
  delete: 'Usuń'
staffRoom: 'Pokój kadry'
gender:
  male: 'Pokój chłopców'
  female: 'Pokój dziewcząt'
</i18n>

<i18n lang="yaml" locale="cs">
hint:
  wishes: 'přeje si: {name}'
  wishedBy: 'přání od: {name}'
  mutual: 'vzájemně s: {name}'
menu:
  label: 'Akce pokoje'
  edit: 'Upravit'
  delete: 'Smazat'
staffRoom: 'Pokoj vedoucích'
gender:
  male: 'Pokoj chlapců'
  female: 'Pokoj dívek'
</i18n>
