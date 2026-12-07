import { api } from '@/services/api';
import type { RoommatePreference } from '@inscriva/common/entities';

export function useRoommatePreferenceService() {
  async function fetchRoommatePreferences(
    eventId: string,
  ): Promise<RoommatePreference[]> {
    const response = await api.get(`events/${eventId}/roommate-preferences/`);

    return response?.data?.data;
  }

  async function updateRoommatePreferences(
    eventId: string,
    registrationId: string,
    registrationIds: string[],
  ): Promise<RoommatePreference[]> {
    const response = await api.put(
      `events/${eventId}/roommate-preferences/${registrationId}/`,
      { registrationIds },
    );

    return response?.data?.data;
  }

  return {
    fetchRoommatePreferences,
    updateRoommatePreferences,
  };
}
