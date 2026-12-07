import type { InjectionKey, Ref } from 'vue';
import type { RoommatePreference } from '@inscriva/common/entities';
import type { Roommate } from '@/types/Room';
import { connectedGroups } from '@/utils/connectedGroups';

/** Ordered from fine to worst; a person shows the worst of their own wishes. */
export const WISH_STATES = ['met', 'pending', 'unmet', 'impossible'] as const;
export type WishState = (typeof WISH_STATES)[number];

export interface Wish {
  from: Roommate;
  to: Roommate;
  state: WishState;
  mutual: boolean;
}

export interface WishStatus {
  state: WishState;
  met: number;
  total: number;
}

export type WishLink = 'wishes' | 'wishedBy' | 'mutual';

export interface WishFilters {
  skipGenderFilter: boolean;
  skipRoleFilter: boolean;
}

export interface RoommateWishes {
  /** The person's own wishes for accepted people. */
  wishesOf(id: string): Wish[];
  /** Wishes others made for the person: information only. */
  wishedBy(id: string): Wish[];
  /** Undefined for people without wishes of their own. */
  statusOf(id: string): WishStatus | undefined;
  /** Everyone linked to the person through any chain of wishes, themselves included. */
  groupOf(id: string): string[];
  /** How the person relates to someone in `others`, strongest first. */
  linkTo(
    id: string,
    others: Roommate[],
  ): { link: WishLink; other: Roommate } | undefined;
  met: number;
  total: number;
  /** Unmet and impossible wishes. */
  problems: Wish[];
  /** Linked groups bigger than the largest room. */
  oversizedGroups: Roommate[][];
}

// Same rules as the room filters: a wish they would block can't be met.
function compatible(a: Roommate, b: Roommate, filters: WishFilters): boolean {
  if (
    !filters.skipGenderFilter &&
    a.gender !== undefined &&
    b.gender !== undefined &&
    a.gender !== b.gender
  ) {
    return false;
  }
  return (
    filters.skipRoleFilter ||
    a.participant === undefined ||
    b.participant === undefined ||
    a.participant === b.participant
  );
}

function wishState(
  from: Roommate,
  to: Roommate,
  roomOf: ReadonlyMap<string, string>,
  filters: WishFilters,
): WishState {
  if (!compatible(from, to, filters)) {
    return 'impossible';
  }
  const fromRoom = roomOf.get(from.id);
  const toRoom = roomOf.get(to.id);
  if (fromRoom === undefined || toRoom === undefined) {
    return 'pending';
  }
  return fromRoom === toRoom ? 'met' : 'unmet';
}

const worse = (a: WishState, b: WishState): WishState =>
  WISH_STATES.indexOf(a) >= WISH_STATES.indexOf(b) ? a : b;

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
  const incoming = new Map<string, Wish[]>();
  const all: Wish[] = [];
  for (const preference of preferences) {
    const from = byId.get(preference.fromRegistrationId);
    const to = byId.get(preference.toRegistrationId);
    if (!from || !to) {
      continue;
    }
    const wish: Wish = {
      from,
      to,
      state: wishState(from, to, roomOf, filters),
      mutual: pairs.has(`${to.id}>${from.id}`),
    };
    all.push(wish);
    outgoing.set(from.id, [...(outgoing.get(from.id) ?? []), wish]);
    incoming.set(to.id, [...(incoming.get(to.id) ?? []), wish]);
  }

  const groupKeys = connectedGroups(all.map((w) => [w.from.id, w.to.id]));
  const members = new Map<string, Roommate[]>();
  for (const [id, key] of groupKeys) {
    members.set(key, [...(members.get(key) ?? []), byId.get(id)!]);
  }

  const statusOf = (id: string): WishStatus | undefined => {
    const wishes = outgoing.get(id);
    if (!wishes?.length) {
      return undefined;
    }
    return {
      state: wishes.map((w) => w.state).reduce(worse),
      met: wishes.filter((w) => w.state === 'met').length,
      total: wishes.length,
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
    wishedBy: (id) => incoming.get(id) ?? [],
    statusOf,
    groupOf: (id) => {
      const key = groupKeys.get(id);
      return key === undefined ? [id] : members.get(key)!.map((p) => p.id);
    },
    linkTo,
    met: all.filter((w) => w.state === 'met').length,
    total: all.length,
    problems: all.filter(
      (w) => w.state === 'unmet' || w.state === 'impossible',
    ),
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
  toggleHighlight(id: string): void;
  /** The name of the room the person sleeps in, if any. */
  roomNameOf(id: string): string | undefined;
}

export const ROOMMATE_WISHES: InjectionKey<RoommateWishesContext> =
  Symbol('roommateWishes');

/** How a person shows while a group is outlined. */
export function highlightClass(
  context: RoommateWishesContext | undefined,
  id: string,
): 'wish-focus' | 'wish-dim' | undefined {
  const group = context?.highlightedGroup.value;
  if (!group) {
    return undefined;
  }
  return group.has(id) ? 'wish-focus' : 'wish-dim';
}
