import { createHash } from 'node:crypto';
import type { Event } from '#generated/prisma/client';

// The event data a form shows or computes with (`setVariables`, file links,
// `computeAmountDue`). Not the waiting list: it is compared for the
// registrant's group alone, and only if the form reads it (`checkDisplayed`).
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
] as const satisfies readonly (keyof Event)[];

/**
 * Changes whenever the event's form, or the event data it shows, changes. The
 * registration page sends back the one it was opened with
 * (`RegistrationDisplayed.formVersion`).
 */
export function formVersionOf(
  event: Pick<Event, (typeof FORM_INPUTS)[number]>,
): string {
  const inputs = FORM_INPUTS.map((key) => event[key]);

  return createHash('sha256').update(JSON.stringify(inputs)).digest('hex');
}
