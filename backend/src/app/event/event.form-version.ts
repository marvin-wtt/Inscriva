import { createHash } from 'node:crypto';
import type { EventWithFreePlaces } from '#app/event/event.types';

// The event data a form shows or computes with (`setVariables`, file links,
// `computeAmountDue`). Free places change with every registration; the form
// only sees whether each group is full (`{event.waitingList}`).
const FORM_INPUTS = [
  'id',
  'form',
  'countries',
  'name',
  'organizer',
  'contactEmail',
  'maxParticipants',
  'startAt',
  'endAt',
  'minAge',
  'maxAge',
  'location',
  'price',
  'currency',
] as const satisfies readonly (keyof EventWithFreePlaces)[];

/**
 * Changes whenever the event's form, or the event data it shows, changes. The
 * registration page sends back the one it was opened with
 * (`RegistrationDisplayed.formVersion`).
 */
export function formVersionOf(event: EventWithFreePlaces): string {
  const inputs: unknown[] = [
    ...FORM_INPUTS.map((key) => event[key]),
    waitingLists(event.freePlaces),
  ];

  return createHash('sha256').update(JSON.stringify(inputs)).digest('hex');
}

function waitingLists(freePlaces: EventWithFreePlaces['freePlaces']) {
  return typeof freePlaces === 'number'
    ? freePlaces <= 0
    : Object.fromEntries(
        Object.entries(freePlaces).map(([group, free]) => [group, free <= 0]),
      );
}
