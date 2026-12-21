import type { Event } from '@inscriva/common/entities';

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/** Whether the query is in the event's name or location in any language, or its organization. */
export function eventMatches(event: Event, query: string): boolean {
  const needle = normalize(query);
  if (!needle) {
    return true;
  }

  return [
    ...Object.values(event.name),
    ...Object.values(event.location ?? {}),
    event.organizationName,
  ].some((text) => normalize(text).includes(needle));
}
