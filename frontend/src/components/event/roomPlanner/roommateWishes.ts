import type { InjectionKey, Ref } from 'vue';
import type { RoommatePreference } from '@inscriva/common/entities';
import type { Roommate } from '@/types/Room';
import { connectedGroups } from '@/utils/connectedGroups';

/**
 * An impossible wish needs no attention, as nothing can be done about it;
 * an unmet one can still be fixed.
 */
export const WISH_STATES = ['met', 'impossible', 'pending', 'unmet'] as const;
export type WishState = (typeof WISH_STATES)[number];

// Shape and color both change, so the state never depends on color alone.
// Only a wish that moving people could meet asks for attention.
export const WISH_ICONS: Record<WishState, string> = {
  met: 'people',
  impossible: 'group_off',
  pending: 'people_outline',
  unmet: 'people_outline',
};
export const WISH_COLORS: Record<WishState, string> = {
  met: 'primary',
  impossible: 'on-surface-variant',
  pending: 'on-surface-variant',
  unmet: 'warning',
};

/** Why a wish is impossible: the room filter that keeps the two apart. */
export type WishConstraint = 'gender' | 'role';

export interface Wish {
  from: Roommate;
  to: Roommate;
  state: WishState;
  /** Set for impossible wishes only. */
  constraint?: WishConstraint;
  mutual: boolean;
}

export type WishLink = 'wishes' | 'wishedBy' | 'mutual';

/** People linked through wishes in either direction, gender and role permitting. */
export interface WishGroup {
  /** Ordered by each group's first wish, so it stays put while beds change. */
  letter: string;
  members: Roommate[];
}

/**
 * Where a person's direct links stand, whoever made the wish: all in their
 * room, one in another room, or someone on either end has no bed yet.
 */
export type LinkState = 'together' | 'pending' | 'split';

export interface Partner {
  person: Roommate;
  /** Seen from the person: whether they, the partner or both made the wish. */
  link: WishLink;
  /** This link on its own. */
  state: LinkState;
}

export interface PersonLinks {
  group: WishGroup;
  /** Directly linked people; the rest of the group is linked through them. */
  partners: Partner[];
  state: LinkState;
}

export interface WishFilters {
  skipGenderFilter: boolean;
  skipRoleFilter: boolean;
}

export interface RoommateWishes {
  /** The person's own wishes for accepted people. */
  wishesOf(id: string): Wish[];
  /** Everyone linked to the person through any chain of wishes, themselves included. */
  groupOf(id: string): string[];
  /** Undefined for people without a link that a room could meet. */
  linksOf(id: string): PersonLinks | undefined;
  /** How the person relates to someone in `others`, strongest first. */
  linkTo(
    id: string,
    others: Roommate[],
  ): { link: WishLink; other: Roommate } | undefined;
  groups: WishGroup[];
  met: number;
  total: number;
  /** Met by moving someone: both have beds, in different rooms. */
  unmet: Wish[];
  /** Ruled out by the room filters. */
  impossible: Wish[];
  /** Linked groups bigger than the largest room. */
  oversizedGroups: Roommate[][];
}

// Same rules as the room filters: a wish they would block can't be met.
function constraintBetween(
  a: Roommate,
  b: Roommate,
  filters: WishFilters,
): WishConstraint | undefined {
  if (
    !filters.skipGenderFilter &&
    a.gender !== undefined &&
    b.gender !== undefined &&
    a.gender !== b.gender
  ) {
    return 'gender';
  }
  if (
    !filters.skipRoleFilter &&
    a.participant !== undefined &&
    b.participant !== undefined &&
    a.participant !== b.participant
  ) {
    return 'role';
  }
  return undefined;
}

function wishState(
  from: Roommate,
  to: Roommate,
  roomOf: ReadonlyMap<string, string>,
): WishState {
  const fromRoom = roomOf.get(from.id);
  const toRoom = roomOf.get(to.id);
  if (fromRoom === undefined || toRoom === undefined) {
    return 'pending';
  }
  return fromRoom === toRoom ? 'met' : 'unmet';
}

/** A, B, … Z, AA, AB, … */
export function groupLetter(index: number): string {
  let letter = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    letter = String.fromCharCode(65 + ((n - 1) % 26)) + letter;
  }
  return letter;
}

function linkState(
  a: string,
  b: string,
  roomOf: ReadonlyMap<string, string>,
): LinkState {
  const roomA = roomOf.get(a);
  const roomB = roomOf.get(b);
  if (roomA === undefined || roomB === undefined) {
    return 'pending';
  }
  return roomA === roomB ? 'together' : 'split';
}

// A broken link outweighs one still waiting for a bed.
function overallState(partners: readonly Partner[]): LinkState {
  const states = new Set(partners.map((p) => p.state));
  return states.has('split')
    ? 'split'
    : states.has('pending')
      ? 'pending'
      : 'together';
}

/**
 * Evaluates every wish between `people` (the accepted registrations). Wishes
 * for anyone else are ignored until that person is accepted.
 */
export function evaluateRoommateWishes(
  preferences: readonly RoommatePreference[],
  people: readonly Roommate[],
  roomOf: ReadonlyMap<string, string>,
  filters: WishFilters,
  largestRoom: number,
): RoommateWishes {
  const byId = new Map(people.map((person) => [person.id, person]));
  const pairs = new Set(
    preferences.map((p) => `${p.fromRegistrationId}>${p.toRegistrationId}`),
  );

  const outgoing = new Map<string, Wish[]>();
  const all: Wish[] = [];
  // ULIDs sort by creation time.
  const links: { id: string; from: string; to: string }[] = [];
  for (const preference of preferences) {
    const from = byId.get(preference.fromRegistrationId);
    // A row without a partner only records "nothing to link".
    const to =
      preference.toRegistrationId === null
        ? undefined
        : byId.get(preference.toRegistrationId);
    if (!from || !to) {
      continue;
    }
    const constraint = constraintBetween(from, to, filters);
    const wish: Wish = {
      from,
      to,
      state: constraint ? 'impossible' : wishState(from, to, roomOf),
      ...(constraint ? { constraint } : {}),
      mutual: pairs.has(`${to.id}>${from.id}`),
    };
    all.push(wish);
    if (!constraint) {
      links.push({ id: preference.id, from: from.id, to: to.id });
    }
    outgoing.set(from.id, [...(outgoing.get(from.id) ?? []), wish]);
  }

  // A wish no room can meet ties nobody to a room, so it links no one.
  const groupKeys = connectedGroups(links.map((l) => [l.from, l.to]));
  const members = new Map<string, Roommate[]>();
  for (const [id, key] of groupKeys) {
    members.set(key, [...(members.get(key) ?? []), byId.get(id)!]);
  }

  const groups = new Map<string, WishGroup>();
  const sortedLinks = links.sort((a, b) => a.id.localeCompare(b.id));
  for (const link of sortedLinks) {
    const key = groupKeys.get(link.from)!;
    if (!groups.has(key)) {
      const group = members.get(key)!;
      groups.set(key, { letter: groupLetter(groups.size), members: group });
    }
  }

  const partners = new Map<string, Map<string, WishLink>>();
  const addPartner = (id: string, other: string, link: WishLink) => {
    const own = partners.get(id) ?? new Map<string, WishLink>();
    const known = own.get(other);
    own.set(other, known && known !== link ? 'mutual' : link);
    partners.set(id, own);
  };
  for (const link of links) {
    addPartner(link.from, link.to, 'wishes');
    addPartner(link.to, link.from, 'wishedBy');
  }

  const linksOf = (id: string): PersonLinks | undefined => {
    const key = groupKeys.get(id);
    if (key === undefined) {
      return undefined;
    }
    const direct = [...partners.get(id)!].map(([other, link]) => ({
      person: byId.get(other)!,
      link,
      state: linkState(id, other, roomOf),
    }));
    return {
      group: groups.get(key)!,
      partners: direct,
      state: overallState(direct),
    };
  };

  const linkTo = (id: string, others: Roommate[]) => {
    let best: { link: WishLink; other: Roommate } | undefined;
    for (const other of others) {
      const wishes = pairs.has(`${id}>${other.id}`);
      const wished = pairs.has(`${other.id}>${id}`);
      if (wishes && wished) {
        return { link: 'mutual' as const, other };
      }
      if (wishes && best?.link !== 'wishes') {
        best = { link: 'wishes', other };
      } else if (wished && !best) {
        best = { link: 'wishedBy', other };
      }
    }
    return best;
  };

  return {
    wishesOf: (id) => outgoing.get(id) ?? [],
    groupOf: (id) => {
      const key = groupKeys.get(id);
      return key === undefined ? [id] : members.get(key)!.map((p) => p.id);
    },
    linksOf,
    linkTo,
    groups: [...groups.values()],
    met: all.filter((w) => w.state === 'met').length,
    total: all.length,
    unmet: all.filter((w) => w.state === 'unmet'),
    impossible: all.filter((w) => w.state === 'impossible'),
    oversizedGroups: [...members.values()].filter(
      (group) => group.length > largestRoom,
    ),
  };
}

/** What the planner page shares with its room cards and bed rows. */
export interface RoommateWishesContext {
  wishes: Ref<RoommateWishes>;
  /** The person whose group is outlined; null when none is. */
  highlighted: Ref<string | null>;
  /** Their group, everyone else is dimmed; null when nothing is outlined. */
  highlightedGroup: Ref<ReadonlySet<string> | null>;
  /** They and the people they are linked to directly. */
  highlightedPartners: Ref<ReadonlySet<string> | null>;
  toggleHighlight(id: string): void;
  /** Outlines the person's group and scrolls to their room. */
  focusPerson(id: string): void;
  /** Opens the wish editor on the person. */
  editWishes(id: string): void;
  /** The name of the room the person sleeps in, if any. */
  roomNameOf(id: string): string | undefined;
}

export const ROOMMATE_WISHES: InjectionKey<RoommateWishesContext> =
  Symbol('roommateWishes');

/** How a person shows while a group is outlined. */
export function highlightClass(
  context: RoommateWishesContext | undefined,
  id: string,
): 'wish-focus' | 'wish-related' | 'wish-dim' | undefined {
  const group = context?.highlightedGroup.value;
  if (!group) {
    return undefined;
  }
  if (context.highlightedPartners.value?.has(id)) {
    return 'wish-focus';
  }
  return group.has(id) ? 'wish-related' : 'wish-dim';
}
