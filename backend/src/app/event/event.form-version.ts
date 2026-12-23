import { createHash } from 'node:crypto';
import type { Event } from '#generated/prisma/client';
import { formFileSlots } from '@inscriva/common/form';
import { isSameSlot, type SlotFile } from '#app/file/file.utils';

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
    slotFiles: SlotFile[];
  },
): string {
  // A replaced document is another one to agree to (architecture/stale-forms.md).
  // Everything `pickSlotFile` picks by counts: the same files can serve another.
  const slots = formFileSlots(event.form);
  const linkedFiles = event.slotFiles
    .filter((file) => slots.some((slot) => isSameSlot(file.field, slot)))
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map((file) => [
      file.id,
      file.field,
      file.group,
      file.locale,
      file.accessLevel,
      file.uploadStatus,
    ]);
  const inputs = [...FORM_INPUTS.map((key) => event[key]), linkedFiles];

  return createHash('sha256').update(JSON.stringify(inputs)).digest('hex');
}
