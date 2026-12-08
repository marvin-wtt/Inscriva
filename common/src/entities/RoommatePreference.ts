import type { Identifiable } from './Identifiable.js';

/**
 * A directed wish: `from` wants to share a room with `to`. Without `to`, the
 * row only records that `from`'s form answers were read and name no one.
 */
export interface RoommatePreference extends Identifiable {
  fromRegistrationId: string;
  toRegistrationId: string | null;
  /** Of the answers the row was saved against; a different one means they changed. */
  answersFingerprint: string | null;
}

/** Replaces all wishes the registration itself made. */
export interface RoommatePreferenceUpdateData {
  registrationIds: string[];
  /** With no ids: the answers were read and name no one to link. */
  nothingToLink?: boolean | undefined;
  answersFingerprint?: string | null | undefined;
}
