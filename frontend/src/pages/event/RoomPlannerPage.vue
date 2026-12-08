<template>
  <page-state-handler
    :error
    :prevent-leave="updateInProgress"
    padding
    class="room-planner row justify-center"
  >
    <registration-data-purged-state
      v-if="registrationsPurged"
      class="col-12"
    />

    <div
      v-else
      class="planner-content col-12 col-md-11 col-lg-10 column no-wrap"
    >
      <page-header
        :title="t('title')"
        :subtitle="t('subtitle')"
        inline-actions
      >
        <template #title-append>
          <q-badge
            v-if="!loading"
            rounded
            class="count-badge"
            :label="rooms.length"
          />
        </template>
        <template #actions>
          <m-btn
            v-if="can('event.rooms.beds.edit')"
            icon="tune"
            square
            round
            text
            :aria-label="t('action.settings')"
          >
            <q-tooltip>{{ t('action.settings') }}</q-tooltip>

            <q-menu
              anchor="bottom right"
              self="top right"
            >
              <q-list class="settings-list">
                <q-item-label header>
                  {{ t('settings.title') }}
                </q-item-label>

                <div class="settings-warning">
                  <q-icon
                    name="warning_amber"
                    size="18px"
                  />
                  <span>{{ t('settings.warning') }}</span>
                </div>

                <q-item tag="label">
                  <q-item-section>
                    <q-item-label>
                      {{ t('settings.skipGenderFilter.label') }}
                    </q-item-label>
                    <q-item-label caption>
                      {{ t('settings.skipGenderFilter.caption') }}
                    </q-item-label>
                  </q-item-section>
                  <q-item-section side>
                    <q-toggle v-model="settings.skipGenderFilter" />
                  </q-item-section>
                </q-item>

                <q-item tag="label">
                  <q-item-section>
                    <q-item-label>
                      {{ t('settings.skipRoleFilter.label') }}
                    </q-item-label>
                    <q-item-label caption>
                      {{ t('settings.skipRoleFilter.caption') }}
                    </q-item-label>
                  </q-item-section>
                  <q-item-section side>
                    <q-toggle v-model="settings.skipRoleFilter" />
                  </q-item-section>
                </q-item>

                <q-separator spaced />

                <q-item-label header>
                  {{ t('settings.sortBy.label') }}
                </q-item-label>

                <div class="settings-sort">
                  <q-btn-toggle
                    v-model="settings.sortBy"
                    class="full-width compact-toggle"
                    spread
                    no-caps
                    rounded
                    unelevated
                    toggle-color="primary"
                    :options="sortByOptions"
                  />
                </div>
              </q-list>
            </q-menu>
          </m-btn>
          <m-btn
            v-if="can('event.rooms.beds.edit')"
            icon="group_add"
            square
            round
            text
            :disable="loading"
            :aria-label="t('action.wishes')"
            @click="editWishes()"
          >
            <q-badge
              v-if="answersToReview > 0"
              floating
              rounded
              color="error"
              :label="answersToReview"
            />
            <q-tooltip>
              {{
                answersToReview > 0
                  ? t('action.wishesToReview', { count: answersToReview })
                  : t('action.wishes')
              }}
            </q-tooltip>
          </m-btn>
          <m-btn
            v-if="can('event.rooms.edit')"
            icon="swap_vert"
            square
            round
            text
            :disable="rooms.length < 2"
            :aria-label="t('action.reorder')"
            @click="orderRooms"
          >
            <q-tooltip>{{ t('action.reorder') }}</q-tooltip>
          </m-btn>
          <m-btn
            v-if="can('event.rooms.edit')"
            :label="isMobile ? undefined : t('action.add')"
            :round="isMobile"
            :aria-label="t('action.add')"
            color="primary"
            icon="add"
            :disabled="loading"
            @click="addRoom"
          >
            <q-tooltip v-if="isMobile">{{ t('action.add') }}</q-tooltip>
          </m-btn>
        </template>
      </page-header>

      <!-- Occupancy stats -->
      <div
        v-if="!loading && rooms.length > 0"
        class="stats-row row items-center"
      >
        <div class="stat-chip">
          <q-icon
            name="hotel"
            size="16px"
          />
          {{ t('stats.beds', { occupied: occupiedBeds, total: totalBeds }) }}
        </div>

        <div
          v-if="missingBeds > 0"
          class="stat-chip stat-chip--negative"
        >
          <q-icon
            name="warning_amber"
            size="16px"
          />
          {{ t('stats.missingBeds', { count: missingBeds }) }}
        </div>

        <div
          v-if="availablePeople.length > 0"
          class="stat-chip stat-chip--attention"
          role="button"
          tabindex="0"
        >
          <q-icon
            name="person_search"
            size="16px"
          />
          {{ t('stats.unassigned', { count: availablePeople.length }) }}

          <q-menu
            anchor="bottom left"
            self="top left"
          >
            <q-list class="unassigned-list">
              <q-item
                v-for="{ person, run, caption } in unassignedEntries"
                :key="person.id"
                :class="[
                  run ? `unassigned-item--${run}` : undefined,
                  highlightClass(wishContext, person.id),
                ]"
              >
                <q-item-section
                  v-if="person.group"
                  avatar
                >
                  <country-icon :country="person.group" />
                </q-item-section>
                <q-item-section>
                  <q-item-label class="row items-center no-wrap">
                    <roommate-group-chip
                      :person
                      class="q-mr-sm"
                    />
                    <span class="ellipsis">{{ person.name }}</span>
                  </q-item-label>
                  <q-item-label
                    v-if="caption"
                    caption
                    class="ellipsis"
                  >
                    {{ caption }}
                  </q-item-label>
                </q-item-section>
                <q-item-section side>
                  <span v-if="person.age !== undefined">
                    {{ person.age }}
                  </span>
                </q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </div>

        <div
          v-else
          class="stat-chip stat-chip--positive"
        >
          <q-icon
            name="check_circle"
            size="16px"
          />
          {{ t('stats.allAssigned') }}
        </div>

        <roommate-wish-summary
          :largest-room
          @focus="focusPerson"
        />

        <div
          v-if="highlightedPerson"
          class="stat-chip stat-chip--highlight"
        >
          <q-icon
            name="people"
            size="16px"
          />
          {{ t('stats.highlight', { name: highlightedPerson.name }) }}
          <q-btn
            icon="close"
            size="10px"
            flat
            round
            dense
            :aria-label="t('action.clearHighlight')"
            @click="highlighted = null"
          />
        </div>
      </div>

      <!-- Empty state -->
      <div
        v-if="!loading && rooms.length === 0"
        class="empty-state col column items-center justify-center"
      >
        <q-icon
          name="meeting_room"
          size="64px"
          class="empty-icon"
        />
        <div class="text-h6 q-mt-md">
          {{ t('empty.title') }}
        </div>
        <div class="text-body2 text-grey-6 q-mt-xs text-center">
          {{ t('empty.message') }}
        </div>
        <m-btn
          v-if="can('event.rooms.edit')"
          class="q-mt-lg"
          :label="t('action.add')"
          color="primary"
          icon="add"
          @click="addRoom"
        />
      </div>

      <!-- Loading skeletons -->
      <div
        v-else-if="loading"
        class="room-grid"
      >
        <room-list-skeleton
          v-for="(capacity, index) in [4, 6, 3, 5]"
          :key="index"
          :capacity
        />
      </div>

      <!-- Room grid -->
      <transition-group
        v-else
        tag="div"
        name="room"
        class="room-grid"
      >
        <room-list
          v-for="room in rooms"
          :id="`room-${room.id}`"
          :key="room.id"
          :room
          :name="room.name"
          :people="availablePeople"
          :placed
          :editable="can('event.rooms.edit')"
          :deletable="can('event.rooms.delete')"
          :assignable="can('event.rooms.beds.edit')"
          :skip-gender-filter="settings.skipGenderFilter"
          :skip-role-filter="settings.skipRoleFilter"
          @edit="editRoom(room)"
          @delete="deleteRoom(room.id)"
          @update="(position, val) => onBedUpdate(room, position, val)"
          @swap="(position, option) => swapBeds(room, position, option)"
        />

        <!-- Room adder skeleton -->
        <room-list-skeleton
          v-if="addLoading"
          key="__add-skeleton"
          :capacity="4"
        />
      </transition-group>
    </div>
  </page-state-handler>
</template>

<script lang="ts" setup>
import PageHeader from '@/components/common/PageHeader.vue';
import { computed, ref } from 'vue';
import { useQuasar } from 'quasar';
import { storeToRefs } from 'pinia';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { useRegistrationsStore } from '@/stores/registration-store';
import { useRoomStore } from '@/stores/room-store';
import type { PlacedRoommate, Roommate, RoomWithRoommates } from '@/types/Room';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import RoomList from '@/components/event/roomPlanner/RoomList.vue';
import RoomListSkeleton from '@/components/event/roomPlanner/RoomListSkeleton.vue';
import RoomOrderDialog from '@/components/event/roomPlanner/dialogs/RoomOrderDialog.vue';
import RoomCreateDialog from '@/components/event/roomPlanner/dialogs/RoomCreateDialog.vue';
import RoomEditDialog from '@/components/event/roomPlanner/dialogs/RoomEditDialog.vue';
import RoommateWishesDialog from '@/components/event/roomPlanner/dialogs/RoommateWishesDialog.vue';
import RoommateGroupChip from '@/components/event/roomPlanner/RoommateGroupChip.vue';
import RoommateWishSummary from '@/components/event/roomPlanner/RoommateWishSummary.vue';
import { highlightClass } from '@/components/event/roomPlanner/roommateWishes';
import { useRoommateWishes } from '@/components/event/roomPlanner/useRoommateWishes';
import { useRoommatePreferenceStore } from '@/stores/roommate-preference-store';
import { useObjectTranslation } from '@/composables/objectTranslation';
import type {
  Room,
  RoomCreateData,
  RoomUpdateData,
  Registration,
} from '@inscriva/common/entities';
import { useI18n } from 'vue-i18n';
import { usePermissions } from '@/composables/permissions';
import RegistrationDataPurgedState from '@/components/privacy/RegistrationDataPurgedState.vue';
import { formatPersonName } from '@/utils/formatters';
import { useRegistrationHelper } from '@/composables/registrationHelper';
import { useEventSettings } from '@/composables/eventSettings';
import { SETTING_KEYS } from '@inscriva/common/settings';
import type { RoomPlannerSettings } from '@inscriva/common/settings';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';

const quasar = useQuasar();
const { t } = useI18n();
const eventDetailsStore = useEventDetailsStore();
const registrationsStore = useRegistrationsStore();
const roomStore = useRoomStore();
const preferenceStore = useRoommatePreferenceStore();
const { to } = useObjectTranslation();
const registrationHelper = useRegistrationHelper();
const { can } = usePermissions();
const { registrationsPurged } = storeToRefs(eventDetailsStore);

const addLoading = ref(false);

const isMobile = computed<boolean>(() => quasar.screen.lt.sm);

const { settings } = useEventSettings<RoomPlannerSettings>(
  SETTING_KEYS.ROOM_PLANNER,
  {
    skipGenderFilter: false,
    skipRoleFilter: false,
    sortBy: 'age',
  },
);

const sortByOptions = computed<
  { label: string; value: RoomPlannerSettings['sortBy'] }[]
>(() => [
  { label: t('settings.sortBy.option.age'), value: 'age' },
  { label: t('settings.sortBy.option.name'), value: 'name' },
  { label: t('settings.sortBy.option.preferences'), value: 'preferences' },
]);

// Started during setup, not awaited: the stores flag themselves loading before
// the first render, so the page renders its skeletons instead of an idle frame.
void registrationsStore.fetchData();
void roomStore.fetchData();
void preferenceStore.fetchData();

const loading = computed<boolean>(() => {
  return (
    registrationsStore.isLoading ||
    roomStore.isLoading ||
    preferenceStore.isLoading
  );
});

const error = computed<string | null>(() => {
  return (
    eventDetailsStore.error ??
    registrationsStore.error ??
    roomStore.error ??
    preferenceStore.error
  );
});

const updateInProgress = computed<boolean>(() => {
  return roomStore.requestPending;
});

const locales = computed<string[] | undefined>(() => {
  return eventDetailsStore.data?.locales;
});

const rooms = computed<RoomWithRoommates[]>(() => {
  if (!roomStore.data) {
    return [];
  }

  return roomStore.data
    .map(mapResponseRoom)
    .sort((a, b) => a.sortOrder - b.sortOrder);
});

const totalBeds = computed<number>(() => {
  return rooms.value.reduce((sum, room) => sum + room.beds.length, 0);
});

const occupiedBeds = computed<number>(() => {
  return rooms.value.reduce(
    (sum, room) => sum + room.beds.filter((bed) => !!bed.person).length,
    0,
  );
});

const missingBeds = computed<number>(() => {
  const required = occupiedBeds.value + availablePeople.value.length;

  return Math.max(0, required - totalBeds.value);
});

const acceptedPeople = computed<Roommate[]>(() => {
  return (registrationsStore.data ?? [])
    .filter((registration) => registration.status === 'ACCEPTED')
    .map(mapRegistrationRoommate);
});

const {
  context: wishContext,
  wishes,
  roomByPerson,
  largestRoom,
  highlighted,
  highlightedPerson,
  focusPerson,
} = useRoommateWishes({
  rooms,
  people: acceptedPeople,
  preferences: () => preferenceStore.data,
  filters: () => settings,
  editWishes,
});

// Form answers about roommates that no one has looked at yet, or that changed.
const answersToReview = computed<number>(() => {
  const accepted = new Set(acceptedPeople.value.map((person) => person.id));
  return preferenceStore.toReview.filter((id) => accepted.has(id)).length;
});

const sortByAge = (a: Roommate, b: Roommate) => (a.age ?? 999) - (b.age ?? 999);
const sortByName = (a: Roommate, b: Roommate) => a.name.localeCompare(b.name);

// The planner's sort setting, shared by the waiting list and the swap list.
function orderPeople(people: Roommate[]): Roommate[] {
  const sorted = [...people].sort(
    settings.sortBy === 'name' ? sortByName : sortByAge,
  );
  if (settings.sortBy !== 'preferences') {
    return sorted;
  }

  // Linked people stay together, groups ordered by their youngest member.
  const groups = new Map<string, Roommate[]>();
  for (const person of sorted) {
    const key = wishes.value.groupOf(person.id).sort()[0]!;
    groups.set(key, [...(groups.get(key) ?? []), person]);
  }
  return [...groups.values()].flat();
}

const placed = computed<PlacedRoommate[]>(() => {
  const all = rooms.value.flatMap((room) =>
    room.beds.flatMap((bed) =>
      bed.person
        ? [
            {
              person: bed.person,
              roomId: room.id,
              roomName: to(room.name),
              bedId: bed.id,
            },
          ]
        : [],
    ),
  );
  const rank = new Map(
    orderPeople(all.map((p) => p.person)).map((person, i) => [person.id, i]),
  );
  return all.sort((a, b) => rank.get(a.person.id)! - rank.get(b.person.id)!);
});

const availablePeople = computed<Roommate[]>(() =>
  orderPeople(
    acceptedPeople.value.filter((person) => !roomByPerson.value.has(person.id)),
  ),
);

type Run = 'start' | 'middle' | 'end';

const unassignedEntries = computed(() => {
  const people = availablePeople.value;
  const grouped = settings.sortBy === 'preferences';
  const sameGroup = (a?: Roommate, b?: Roommate) =>
    !!a && !!b && wishes.value.groupOf(a.id).includes(b.id);

  return people.map((person, index) => {
    let run: Run | undefined;
    if (grouped) {
      const prev = sameGroup(people[index - 1], person);
      const next = sameGroup(person, people[index + 1]);
      run = prev && next ? 'middle' : next ? 'start' : prev ? 'end' : undefined;
    }
    return { person, run, caption: wishTarget(person) };
  });
});

// Where the first wished person who already has a bed sleeps.
function wishTarget(person: Roommate): string | undefined {
  for (const wish of wishes.value.wishesOf(person.id)) {
    const room = roomByPerson.value.get(wish.to.id);
    if (!room || wish.state === 'impossible') {
      continue;
    }
    const free = room.beds.filter((bed) => !bed.person).length;
    return t('wishTarget', {
      name: wish.to.name,
      room: to(room.name),
      free,
    });
  }
  return undefined;
}

function editWishes(personId?: string) {
  quasar.dialog({
    component: RoommateWishesDialog,
    componentProps: {
      people: [...acceptedPeople.value].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
      initialPersonId: personId ?? highlighted.value,
    },
  });
}

function addRoom() {
  quasar
    .dialog({
      component: RoomCreateDialog,
      componentProps: {
        locales: locales.value,
      },
    })
    .onOk((payload: RoomCreateData) => {
      void createRoom(payload);
    });
}

function editRoom(room: RoomWithRoommates): void {
  const roomUpdate: RoomUpdateData = {
    name: room.name,
  };

  quasar
    .dialog({
      component: RoomEditDialog,
      componentProps: {
        room: roomUpdate,
        capacity: room.beds.length,
        minCapacity: Math.max(
          room.beds.filter((bed) => bed.person != null).length,
          1,
        ),
        locales: locales.value,
      },
    })
    .onOk(({ capacity, ...payload }: RoomUpdateData) => {
      // An unchanged count is stale if beds changed elsewhere meanwhile.
      const resized = capacity !== undefined && capacity !== room.beds.length;
      void updateRoom(room, resized ? { ...payload, capacity } : payload);
    });
}

function orderRooms() {
  quasar
    .dialog({
      component: RoomOrderDialog,
      componentProps: {
        rooms: rooms.value,
      },
      persistent: true,
    })
    .onOk((payload: RoomWithRoommates[]) => {
      void bulkUpdateRooms(payload);
    });
}

function onBedUpdate(
  room: RoomWithRoommates,
  position: number,
  roommate: Roommate | null,
) {
  void updateBed(room, position, roommate);
}

function createRoom(createData: RoomCreateData) {
  return roomStore.createData(createData);
}

function updateRoom(room: RoomWithRoommates, updateData: RoomUpdateData) {
  return roomStore.updateData(room.id, updateData);
}

function bulkUpdateRooms(rooms: RoomWithRoommates[]) {
  return roomStore.reorder(rooms);
}

function deleteRoom(roomId: string) {
  return roomStore.deleteData(roomId);
}

async function updateBed(
  room: RoomWithRoommates,
  position: number,
  person: Roommate | null,
) {
  const bedId = room.beds[position]?.id;
  if (bedId === undefined) {
    return;
  }

  try {
    await roomStore.updateBed(room.id, bedId, person?.id ?? null);
  } finally {
    // The registration store holds each person's room as well — invalidated
    // even on failure, as the server may have applied it.
    registrationsStore.invalidate();
  }
}

async function swapBeds(
  room: RoomWithRoommates,
  position: number,
  option: PlacedRoommate,
) {
  const bedId = room.beds[position]?.id;
  if (bedId === undefined) {
    return;
  }

  try {
    await roomStore.swapBeds(room.id, bedId, option.bedId);
  } finally {
    registrationsStore.invalidate();
  }
}

function mapRegistrationRoommate(registration: Registration): Roommate {
  const name = formatPersonName(registrationHelper.uniqueName(registration));
  const age = registrationHelper.age(registration);
  const gender = registrationHelper.gender(registration);
  const group = registrationHelper.group(registration);
  const participant = registrationHelper.participant(registration);
  const role = registrationHelper.role(registration);

  return {
    id: registration.id,
    name,
    age,
    gender,
    group,
    participant,
    role,
  };
}

function mapResponseRoom(room: Room): RoomWithRoommates {
  return {
    id: room.id,
    name: room.name,
    sortOrder: room.sortOrder,
    beds: room.beds.map((bed) => {
      return {
        id: bed.id,
        person: findRegistrationById(bed.registrationId),
      };
    }),
  };
}

function findRegistrationById(registrationId: string | null) {
  if (!registrationId) {
    return null;
  }

  const registrations = registrationsStore.data;
  if (!registrations) {
    return null;
  }

  const registration = registrations.find(
    (value) => value.id === registrationId,
  );
  if (!registration) {
    return null;
  }

  return mapRegistrationRoommate(registration);
}
</script>

<style scoped>
.planner-content {
  min-width: 0;
}

.count-badge {
  min-width: 20px;
  padding: 2px 8px;
  justify-content: center;

  background: var(--md3-surface-container-high);
  color: var(--md3-on-surface-variant);

  font-size: 12px;
  font-weight: 600;
}

.stats-row {
  gap: 8px;

  margin-top: 16px;
}

.stat-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;

  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--md3-outline-variant);
  border-radius: 8px;

  background: transparent;
  color: var(--md3-on-surface-variant);

  font-size: 13px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.stat-chip--attention {
  border-color: transparent;

  background: var(--md3-warning-container);
  color: var(--md3-on-warning-container);

  cursor: pointer;
}

.stat-chip--positive {
  color: var(--md3-positive);
}

.stat-chip--negative {
  border-color: transparent;

  background: var(--md3-error-container);
  color: var(--md3-on-error-container);
}

.settings-list {
  min-width: 300px;
  max-width: 360px;
}

.settings-sort {
  padding: 0 16px 16px;
}

.settings-warning {
  display: flex;
  align-items: flex-start;
  gap: 8px;

  margin: 0 16px 8px;
  padding: 10px 12px;
  border-radius: 8px;

  background: var(--md3-warning-container);
  color: var(--md3-on-warning-container);

  font-size: 12px;
  line-height: 1.4;
}

.settings-warning .q-icon {
  flex-shrink: 0;

  margin-top: 1px;
}

.stat-chip--highlight {
  padding-right: 4px;
  border-color: var(--md3-primary);

  color: var(--md3-primary);
}

.unassigned-item--start,
.unassigned-item--middle,
.unassigned-item--end {
  border-left: 3px solid var(--md3-primary);
}

.unassigned-item--start {
  border-top-left-radius: 8px;
}

.unassigned-item--end {
  border-bottom-left-radius: 8px;
}

.wish-focus {
  background: rgba(var(--md3-primary-rgb), 0.08);
}

.wish-dim {
  opacity: 0.4;
}

.unassigned-list {
  min-width: 220px;
  max-height: 320px;
  overflow: auto;
}

.room-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 12px;
  align-items: start;

  margin-top: 16px;
}

.empty-state {
  padding: 48px 16px;
}

.empty-icon {
  color: var(--md3-on-surface-variant);

  opacity: 0.6;
}

.room-enter-active,
.room-leave-active {
  transition: opacity 0.3s ease;
}

.room-move {
  transition: transform 0.3s cubic-bezier(0.2, 0, 0, 1);
}

.room-enter-from,
.room-leave-to {
  opacity: 0;
}
</style>

<i18n lang="yaml" locale="en">
title: 'Room planner'
subtitle: 'Assign participants and staff to rooms and beds.'

action:
  add: 'Add room'
  reorder: 'Reorder rooms'
  wishes: 'Roommate wishes'
  wishesToReview: 'Roommate wishes: {count} answers to review'
  clearHighlight: 'Show everyone'
  settings: 'Planner settings'

stats:
  beds: '{occupied} of {total} beds filled'
  missingBeds: '{count} beds missing'
  unassigned: '{count} waiting for a bed'
  allAssigned: 'Everyone has a bed'
  highlight: 'Wishes of {name}'

settings:
  sortBy:
    label: 'Sort unassigned people by'
    option:
      age: 'Age'
      name: 'Name'
      preferences: 'Wishes'
  title: 'Assignment filters'
  skipGenderFilter:
    label: 'Skip gender filter'
    caption: 'Suggest people regardless of the gender of the room'
  skipRoleFilter:
    label: 'Skip role filter'
    caption: 'Allow mixing participants and staff in a room'
  warning: 'These filters prevent accidentally mixing genders or roles within a room. Skipping them is usually a bad idea — only do so in exceptional cases.'

empty:
  title: 'No rooms yet'
  message: 'Create rooms to start assigning people to beds.'

wishTarget: '{name} is in {room} ({free} free)'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Zimmerplaner'
subtitle: 'Teilnehmende und Betreuende auf Zimmer und Betten verteilen.'

action:
  add: 'Zimmer hinzufügen'
  reorder: 'Zimmer sortieren'
  wishes: 'Zimmerwünsche'
  wishesToReview: 'Zimmerwünsche: {count} Antworten zu prüfen'
  clearHighlight: 'Alle anzeigen'
  settings: 'Planer-Einstellungen'

stats:
  beds: '{occupied} von {total} Betten belegt'
  missingBeds: '{count} Betten fehlen'
  unassigned: '{count} ohne Bett'
  allAssigned: 'Alle haben ein Bett'
  highlight: 'Wünsche von {name}'

settings:
  sortBy:
    label: 'Nicht zugewiesene Personen sortieren nach'
    option:
      age: 'Alter'
      name: 'Name'
      preferences: 'Wünsche'
  title: 'Zuweisungsfilter'
  skipGenderFilter:
    label: 'Geschlechterfilter überspringen'
    caption: 'Personen unabhängig vom Geschlecht des Zimmers vorschlagen'
  skipRoleFilter:
    label: 'Rollenfilter überspringen'
    caption: 'Teilnehmende und Betreuende in einem Zimmer mischen'
  warning: 'Diese Filter verhindern, dass Geschlechter oder Rollen in einem Zimmer versehentlich gemischt werden. Das Überspringen ist meist keine gute Idee — nur in Ausnahmefällen verwenden.'

empty:
  title: 'Noch keine Zimmer'
  message: 'Erstelle Zimmer, um Personen Betten zuzuweisen.'

wishTarget: '{name} ist in {room} ({free} frei)'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Planificateur de chambres'
subtitle: 'Répartissez les participants et les encadrants dans les chambres.'

action:
  add: 'Ajouter une chambre'
  reorder: 'Réorganiser les chambres'
  wishes: 'Souhaits de chambre'
  wishesToReview: 'Souhaits de chambre : {count} réponses à vérifier'
  clearHighlight: 'Afficher tout le monde'
  settings: 'Paramètres du planificateur'

stats:
  beds: '{occupied} lits occupés sur {total}'
  missingBeds: '{count} lits manquants'
  unassigned: '{count} sans lit'
  allAssigned: 'Tout le monde a un lit'
  highlight: 'Souhaits de {name}'

settings:
  sortBy:
    label: 'Trier les personnes non affectées par'
    option:
      age: 'Âge'
      name: 'Nom'
      preferences: 'Souhaits'
  title: "Filtres d'attribution"
  skipGenderFilter:
    label: 'Ignorer le filtre de genre'
    caption: 'Proposer des personnes quel que soit le genre de la chambre'
  skipRoleFilter:
    label: 'Ignorer le filtre de rôle'
    caption: 'Mélanger participants et encadrants dans une chambre'
  warning: "Ces filtres évitent de mélanger par erreur les genres ou les rôles dans une chambre. Les ignorer est généralement une mauvaise idée — à n'utiliser que dans des cas exceptionnels."

empty:
  title: 'Pas encore de chambres'
  message: 'Créez des chambres pour commencer à attribuer des lits.'

wishTarget: '{name} est dans {room} ({free} libre(s))'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Planer pokoi'
subtitle: 'Przydziel uczestników i kadrę do pokoi i łóżek.'

action:
  add: 'Dodaj pokój'
  reorder: 'Zmień kolejność pokoi'
  wishes: 'Życzenia dotyczące pokoi'
  wishesToReview: 'Życzenia dotyczące pokoi: odpowiedzi do sprawdzenia: {count}'
  clearHighlight: 'Pokaż wszystkich'
  settings: 'Ustawienia planera'

stats:
  beds: 'Zajęte łóżka: {occupied} z {total}'
  missingBeds: 'Brakuje łóżek: {count}'
  unassigned: '{count} bez łóżka'
  allAssigned: 'Wszyscy mają łóżko'
  highlight: 'Życzenia: {name}'

settings:
  sortBy:
    label: 'Sortuj nieprzydzielone osoby według'
    option:
      age: 'Wiek'
      name: 'Imię'
      preferences: 'Życzenia'
  title: 'Filtry przydzielania'
  skipGenderFilter:
    label: 'Pomiń filtr płci'
    caption: 'Proponuj osoby niezależnie od płci pokoju'
  skipRoleFilter:
    label: 'Pomiń filtr roli'
    caption: 'Pozwól mieszać uczestników i kadrę w pokoju'
  warning: 'Te filtry zapobiegają przypadkowemu mieszaniu płci lub ról w pokoju. Ich pomijanie jest zwykle złym pomysłem — używaj tylko w wyjątkowych przypadkach.'

empty:
  title: 'Brak pokoi'
  message: 'Utwórz pokoje, aby zacząć przydzielać łóżka.'

wishTarget: '{name} jest w {room} (wolne: {free})'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Plánovač pokojů'
subtitle: 'Rozdělte účastníky a vedoucí do pokojů a lůžek.'

action:
  add: 'Přidat pokoj'
  reorder: 'Změnit pořadí pokojů'
  wishes: 'Přání spolubydlících'
  wishesToReview: 'Přání spolubydlících: odpovědi ke kontrole: {count}'
  clearHighlight: 'Zobrazit všechny'
  settings: 'Nastavení plánovače'

stats:
  beds: 'Obsazeno {occupied} z {total} lůžek'
  missingBeds: 'Chybí lůžka: {count}'
  unassigned: '{count} bez lůžka'
  allAssigned: 'Všichni mají lůžko'
  highlight: 'Přání: {name}'

settings:
  sortBy:
    label: 'Řadit nepřiřazené osoby podle'
    option:
      age: 'Věk'
      name: 'Jméno'
      preferences: 'Přání'
  title: 'Filtry přiřazování'
  skipGenderFilter:
    label: 'Přeskočit filtr pohlaví'
    caption: 'Navrhovat osoby bez ohledu na pohlaví pokoje'
  skipRoleFilter:
    label: 'Přeskočit filtr rolí'
    caption: 'Povolit míchání účastníků a vedoucích v pokoji'
  warning: 'Tyto filtry brání nechtěnému míchání pohlaví nebo rolí v pokoji. Jejich přeskočení obvykle není dobrý nápad — používejte jen ve výjimečných případech.'

empty:
  title: 'Zatím žádné pokoje'
  message: 'Vytvořte pokoje a začněte přiřazovat lůžka.'

wishTarget: '{name} je v pokoji {room} (volno: {free})'
</i18n>
