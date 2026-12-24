import type { PresetInternalField } from '../types.js';

/** Also the headings of their columns. */
export const INTERNAL_FIELD_LABELS = {
  arrived: {
    en: 'Arrived',
    de: 'Angekommen',
    fr: 'Arrivé(e)',
    pl: 'Na miejscu',
    cs: 'Na místě',
  },
  arrival: {
    en: 'Arrival',
    de: 'Anreise',
    fr: 'Arrivée',
    pl: 'Przyjazd',
    cs: 'Příjezd',
  },
  departure: {
    en: 'Departure',
    de: 'Abreise',
    fr: 'Départ',
    pl: 'Wyjazd',
    cs: 'Odjezd',
  },
  travel_notes: {
    en: 'Travel notes',
    de: 'Reisenotizen',
    fr: 'Notes de voyage',
    pl: 'Notatki podróżne',
    cs: 'Poznámky k cestě',
  },
} as const;

export default [
  { key: 'arrived', label: INTERNAL_FIELD_LABELS.arrived, type: 'CHECKBOX' },
  { key: 'arrival', label: INTERNAL_FIELD_LABELS.arrival, type: 'TEXT' },
  { key: 'departure', label: INTERNAL_FIELD_LABELS.departure, type: 'TEXT' },
  {
    key: 'travel_notes',
    label: INTERNAL_FIELD_LABELS.travel_notes,
    type: 'TEXT',
  },
] satisfies PresetInternalField[];
