import type { Identifiable } from './Identifiable.js';

/** A directed wish: `from` wants to share a room with `to`. */
export interface RoommatePreference extends Identifiable {
  fromRegistrationId: string;
  toRegistrationId: string;
}

/** Replaces all wishes the registration itself made. */
export interface RoommatePreferenceUpdateData {
  registrationIds: string[];
}
