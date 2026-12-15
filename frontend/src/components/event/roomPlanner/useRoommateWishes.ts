import { computed, provide, ref, toValue, type MaybeRefOrGetter } from 'vue';
import type { RoommatePreference } from '@inscriva/common/entities';
import type { Roommate, RoomWithRoommates } from '@/types/Room';
import { useObjectTranslation } from '@/composables/objectTranslation';
import {
  evaluateRoommateWishes,
  ROOMMATE_WISHES,
  type RoommateWishes,
  type RoommateWishesContext,
  type WishFilters,
} from '@/components/event/roomPlanner/roommateWishes';

/**
 * Evaluates the wishes against the current rooms and shares the result, and
 * which group is outlined, with the room cards below the calling page.
 */
export function useRoommateWishes(options: {
  rooms: MaybeRefOrGetter<RoomWithRoommates[]>;
  /** The accepted registrations. */
  people: MaybeRefOrGetter<Roommate[]>;
  preferences: MaybeRefOrGetter<RoommatePreference[] | undefined>;
  filters: MaybeRefOrGetter<WishFilters>;
  editWishes: (id: string) => void;
}) {
  const { to } = useObjectTranslation();

  const roomByPerson = computed<Map<string, RoomWithRoommates>>(() => {
    const result = new Map<string, RoomWithRoommates>();
    for (const room of toValue(options.rooms)) {
      for (const bed of room.beds) {
        if (bed.person) {
          result.set(bed.person.id, room);
        }
      }
    }
    return result;
  });

  const largestRoom = computed<number>(() =>
    Math.max(0, ...toValue(options.rooms).map((room) => room.beds.length)),
  );

  const wishes = computed<RoommateWishes>(() =>
    evaluateRoommateWishes(
      toValue(options.preferences) ?? [],
      toValue(options.people),
      new Map([...roomByPerson.value].map(([id, room]) => [id, room.id])),
      toValue(options.filters),
      largestRoom.value,
    ),
  );

  const highlighted = ref<string | null>(null);

  const highlightedPerson = computed<Roommate | undefined>(() =>
    toValue(options.people).find((person) => person.id === highlighted.value),
  );

  function roomNameOf(id: string): string | undefined {
    const room = roomByPerson.value.get(id);
    return room ? to(room.name) : undefined;
  }

  // Outlines the person's group and brings their room into view.
  function focusPerson(id: string) {
    highlighted.value = id;
    const room = roomByPerson.value.get(id);
    if (room) {
      document
        .getElementById(`room-${room.id}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  const context: RoommateWishesContext = {
    wishes,
    highlighted,
    highlightedGroup: computed(() =>
      highlightedPerson.value
        ? new Set(wishes.value.groupOf(highlightedPerson.value.id))
        : null,
    ),
    highlightedPartners: computed(() => {
      const person = highlightedPerson.value;
      if (!person) {
        return null;
      }
      const partners = wishes.value.linksOf(person.id)?.partners ?? [];
      return new Set([person.id, ...partners.map((p) => p.person.id)]);
    }),
    toggleHighlight(id) {
      highlighted.value = highlighted.value === id ? null : id;
    },
    roomNameOf,
    focusPerson,
    editWishes: options.editWishes,
  };
  provide(ROOMMATE_WISHES, context);

  return {
    context,
    wishes,
    roomByPerson,
    largestRoom,
    highlighted,
    highlightedPerson,
    roomNameOf,
    focusPerson,
  };
}
