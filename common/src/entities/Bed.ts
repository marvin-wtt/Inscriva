import type { Identifiable } from './Identifiable.js';

export interface Bed extends Identifiable {
  registrationId: string | null;
}

/** The bed whose occupant trades places with the addressed bed's. */
export interface BedSwapData {
  bedId: string;
}
