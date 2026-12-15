import { api } from '@/services/api';
import type {
  RoommatePreference,
  RoommatePreferenceUpdateData,
} from '@inscriva/common/entities';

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
    data: RoommatePreferenceUpdateData,
  ): Promise<RoommatePreference[]> {
    const response = await api.put(
      `events/${eventId}/roommate-preferences/${registrationId}/`,
      data,
    );

    return response?.data?.data;
  }

  return {
    fetchRoommatePreferences,
    updateRoommatePreferences,
  };
}
