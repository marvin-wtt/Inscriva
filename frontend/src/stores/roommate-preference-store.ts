import { defineStore } from 'pinia';
import { useAPIService } from '@/services/APIService';
import { useCollection, useRouteKey } from '@/composables/resource';
import type { RoommatePreference } from '@inscriva/common/entities';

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
    const preferences = useCollection<RoommatePreference>({
      name: 'roommatePreference',
      key: useRouteKey('eventId'),
      fetch: (eventId) => api.fetchRoommatePreferences(eventId),
      // A save replaces rows, so it arrives as a collection invalidation.
      realtime: { resource: 'roommate_preference' },
    });

    function fetchData(eventId?: string) {
      return preferences.load(eventId);
    }

    // Replaces the wishes the registration made; wishes about it stay.
    function updateWishes(
      registrationId: string,
      registrationIds: string[],
    ): Promise<RoommatePreference[]> {
      return preferences.mutate(
        'update',
        (eventId) =>
          api.updateRoommatePreferences(
            eventId,
            registrationId,
            registrationIds,
          ),
        {
          apply: (list, wishes) => withWishesOf(list, registrationId, wishes),
        },
      );
    }

    return {
      data: preferences.data,
      isLoading: preferences.isLoading,
      error: preferences.error,
      reset: preferences.reset,
      fetchData,
      updateWishes,
    };
  },
);
