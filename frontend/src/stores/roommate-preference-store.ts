import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import { useAPIService } from '@/services/APIService';
import { useCollection, useRouteKey } from '@/composables/resource';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { useRegistrationsStore } from '@/stores/registration-store';
import type {
  RoommatePreference,
  RoommatePreferenceUpdateData,
} from '@inscriva/common/entities';
import {
  answerReview,
  answersFingerprint,
  createWishAnswerReader,
  type AnswerReview,
} from '@/components/event/roomPlanner/roommateWishAnswers';

function withWishesOf(
  list: RoommatePreference[],
  registrationId: string,
  wishes: RoommatePreference[],
): RoommatePreference[] {
  return [
    ...list.filter((item) => item.fromRegistrationId !== registrationId),
    ...wishes,
  ];
}

export const useRoommatePreferenceStore = defineStore(
  'roommatePreference',
  () => {
    const api = useAPIService();
    const eventStore = useEventDetailsStore();
    const registrationsStore = useRegistrationsStore();

    const preferences = useCollection<RoommatePreference>({
      name: 'roommatePreference',
      key: useRouteKey('eventId'),
      fetch: (eventId) => api.fetchRoommatePreferences(eventId),
      // A save replaces rows, so it arrives as a collection invalidation.
      realtime: { resource: 'roommate_preference' },
    });

    const rowsByPerson = computed(() => {
      const result = new Map<string, RoommatePreference[]>();
      for (const row of preferences.data.value ?? []) {
        const rows = result.get(row.fromRegistrationId) ?? [];
        rows.push(row);
        result.set(row.fromRegistrationId, rows);
      }
      return result;
    });

    const readAnswers = computed(() =>
      createWishAnswerReader(eventStore.data?.form),
    );

    // Reading answers runs the survey, so each registration is read once per edit.
    let cache = new Map<string, { updatedAt: unknown; answers: string[] }>();
    watch(readAnswers, () => (cache = new Map()));

    /** The roommate wish answers by registration; only non-empty ones. */
    const answers = computed<Map<string, string[]>>(() => {
      const read = readAnswers.value;
      const result = new Map<string, string[]>();
      if (!read) {
        return result;
      }
      for (const registration of registrationsStore.data ?? []) {
        let entry = cache.get(registration.id);
        if (!entry || entry.updatedAt !== registration.updatedAt) {
          entry = {
            updatedAt: registration.updatedAt,
            answers: read(registration.data),
          };
          cache.set(registration.id, entry);
        }
        if (entry.answers.length > 0) {
          result.set(registration.id, entry.answers);
        }
      }
      return result;
    });

    const fingerprints = ref(new Map<string, string | null>());
    watch(
      answers,
      async (current, _, onCleanup) => {
        let stale = false;
        onCleanup(() => (stale = true));
        const entries = await Promise.all(
          [...current].map(
            async ([id, list]) => [id, await answersFingerprint(list)] as const,
          ),
        );
        if (!stale) {
          fingerprints.value = new Map(entries);
        }
      },
      { immediate: true },
    );

    function answersOf(id: string): string[] {
      return answers.value.get(id) ?? [];
    }

    /** Undefined for someone without answers. */
    function reviewOf(id: string): AnswerReview | undefined {
      if (!answers.value.has(id)) {
        return undefined;
      }
      return answerReview(
        rowsByPerson.value.get(id) ?? [],
        fingerprints.value.get(id),
      );
    }

    /** Whoever's answers wait for a look, changed ones first. */
    const toReview = computed<string[]>(() => {
      const open: string[] = [];
      const changed: string[] = [];
      for (const id of answers.value.keys()) {
        const review = reviewOf(id);
        if (review === 'open') {
          open.push(id);
        } else if (review === 'changed') {
          changed.push(id);
        }
      }
      return [...changed, ...open];
    });

    function fetchData(eventId?: string) {
      return preferences.load(eventId);
    }

    // Every save also records the answers it was made from.
    async function save(
      registrationId: string,
      data: Omit<RoommatePreferenceUpdateData, 'answersFingerprint'>,
    ): Promise<RoommatePreference[]> {
      const update = {
        ...data,
        answersFingerprint: await answersFingerprint(answersOf(registrationId)),
      };
      return preferences.mutate(
        'update',
        (eventId) =>
          api.updateRoommatePreferences(eventId, registrationId, update),
        {
          apply: (list, wishes) => withWishesOf(list, registrationId, wishes),
        },
      );
    }

    /**
     * Replaces the wishes the registration made; wishes about it stay. No
     * wishes from someone who answered the question mean "nothing to link".
     */
    function saveWishes(registrationId: string, registrationIds: string[]) {
      const nothingToLink =
        registrationIds.length === 0 && answersOf(registrationId).length > 0;
      return save(registrationId, {
        registrationIds,
        ...(nothingToLink ? { nothingToLink } : {}),
      });
    }

    /** Who the person wishes for; without "nothing to link". */
    function wishesOf(id: string): string[] {
      return (rowsByPerson.value.get(id) ?? []).flatMap((row) =>
        row.toRegistrationId === null ? [] : [row.toRegistrationId],
      );
    }

    return {
      data: preferences.data,
      isLoading: preferences.isLoading,
      error: preferences.error,
      reset: preferences.reset,
      hasAnswers: computed(() => readAnswers.value !== null),
      toReview,
      answersOf,
      reviewOf,
      wishesOf,
      fetchData,
      saveWishes,
    };
  },
);
