import { createHash } from 'node:crypto';
import type { Event, File } from '#generated/prisma/client';
import { formFileSlots } from '@inscriva/common/form';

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
 * Changes whenever the event's form, the event data it shows, or a file it
 * links to changes. The registration page sends back the one it was opened
 * with (`RegistrationDisplayed.formVersion`).
 */
export function formVersionOf(
  event: Pick<Event, (typeof FORM_INPUTS)[number]> & {
    slotFiles: Pick<File, 'id' | 'field'>[];
  },
): string {
  // A replaced document is another one to agree to (architecture/stale-forms.md).
  const slots = new Set(formFileSlots(event.form));
  const linkedFiles = event.slotFiles
    .filter((file) => file.field !== null && slots.has(file.field))
    .map((file) => file.id)
    .sort();
  const inputs = [...FORM_INPUTS.map((key) => event[key]), linkedFiles];

  return createHash('sha256').update(JSON.stringify(inputs)).digest('hex');
}
