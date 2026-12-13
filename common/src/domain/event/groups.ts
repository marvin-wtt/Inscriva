import type { PerGroup } from '../../entities/index.js';
import {
  allGroupValues,
  forGroup,
  sumGroupValues,
} from '../../utils/perGroup.js';

/**
 * The group a registration belongs to: the one it selected, or the event's
 * only one. A selection the event doesn't run counts as none — no per-group
 * value or template exists for it. An event's groups are its countries.
 */
export function eventGroup(
  event: { countries: readonly string[] },
  selected: string | null | undefined,
): string | null {
  const groups = event.countries.map((group) => group.toLowerCase());
  const group = selected?.toLowerCase();

  if (group && groups.includes(group)) {
    return group;
  }

  return groups.length === 1 ? groups[0] : null;
}

export interface EventGroupFieldData {
  organizer: PerGroup<string>;
  contactEmail: PerGroup<string>;
  maxParticipants: PerGroup<number>;
  freePlaces?: PerGroup<number> | null;
}

/**
 * An event's per-group fields for one group — the single rule the form and
 * the mails resolve them by. Without a group (or one the event has no value
 * for) the texts name every group's value and the limit is the event's total;
 * the waiting list stays unresolved, since it must not be decided by another
 * group's count.
 */
export function eventGroupFields(
  event: EventGroupFieldData,
  group: string | null,
) {
  return {
    organizer:
      forGroup(event.organizer, group) ??
      allGroupValues(event.organizer).filter(Boolean).join(' / '),
    contactEmail:
      forGroup(event.contactEmail, group) ??
      allGroupValues(event.contactEmail).filter(Boolean).join(', '),
    // Without a group the limit is the event's — the total, even where every
    // group happens to have the same one.
    maxParticipants:
      (group ? forGroup(event.maxParticipants, group) : undefined) ??
      sumGroupValues(event.maxParticipants),
    // Whether a registration now goes onto the waiting list. Not the count:
    // it would change the form with every registration (`formVersion`).
    waitingList: waitingListOf(forGroup(event.freePlaces, group)),
  };
}

function waitingListOf(freePlaces: number | undefined): boolean | null {
  return freePlaces === undefined ? null : freePlaces <= 0;
}
