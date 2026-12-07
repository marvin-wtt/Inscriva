import { describe, expect, it } from 'vitest';
import type { RoommatePreference } from '@inscriva/common/entities';
import type { Roommate } from '@/types/Room';
import { evaluateRoommateWishes } from './roommateWishes';

const person = (id: string, extra: Partial<Roommate> = {}): Roommate => ({
  id,
  name: id.toUpperCase(),
  gender: 'f',
  participant: true,
  ...extra,
});

const wish = (from: string, to: string): RoommatePreference => ({
  id: `${from}${to}`,
  fromRegistrationId: from,
  toRegistrationId: to,
});

const filters = { skipGenderFilter: false, skipRoleFilter: false };
const people = [person('a'), person('b'), person('c')];

function evaluate(
  preferences: RoommatePreference[],
  rooms: Record<string, string>,
  options: { people?: Roommate[]; largestRoom?: number } = {},
) {
  return evaluateRoommateWishes(
    preferences,
    options.people ?? people,
    new Map(Object.entries(rooms)),
    filters,
    options.largestRoom ?? 4,
  );
}

describe('evaluateRoommateWishes', () => {
  // A→B, B→C: each wish is judged on its own, and a person's status only
  // reflects the wishes they made.
  it.each([
    { rooms: { a: 'r1', b: 'r1', c: 'r1' }, a: 'met', b: 'met' },
    { rooms: { a: 'r1', b: 'r1', c: 'r2' }, a: 'met', b: 'unmet' },
    { rooms: { a: 'r2', b: 'r1', c: 'r1' }, a: 'unmet', b: 'met' },
    { rooms: { b: 'r1', c: 'r1' }, a: 'pending', b: 'met' },
  ])('judges a chain per wish: $rooms', ({ rooms, a, b }) => {
    const result = evaluate([wish('a', 'b'), wish('b', 'c')], rooms);

    expect(result.statusOf('a')?.state).toBe(a);
    expect(result.statusOf('b')?.state).toBe(b);
    expect(result.statusOf('c')).toBeUndefined();
  });

  it('shows the worst of several wishes with the met count', () => {
    const result = evaluate([wish('a', 'b'), wish('a', 'c')], {
      a: 'r1',
      b: 'r1',
      c: 'r2',
    });

    expect(result.statusOf('a')).toEqual({ state: 'unmet', met: 1, total: 2 });
  });

  it('marks wishes the room filters would block as impossible', () => {
    const mixed = [
      person('a'),
      person('b', { gender: 'm' }),
      person('c', { participant: false }),
    ];
    const result = evaluate(
      [wish('a', 'b'), wish('a', 'c')],
      {},
      {
        people: mixed,
      },
    );

    expect(result.wishesOf('a').map((w) => w.state)).toEqual([
      'impossible',
      'impossible',
    ]);

    const relaxed = evaluateRoommateWishes(
      [wish('a', 'b')],
      mixed,
      new Map(),
      { skipGenderFilter: true, skipRoleFilter: false },
      4,
    );
    expect(relaxed.statusOf('a')?.state).toBe('pending');
  });

  it('ignores wishes involving people who are not accepted', () => {
    const result = evaluate([wish('a', 'x'), wish('x', 'a')], {});

    expect(result.statusOf('a')).toBeUndefined();
    expect(result.wishedBy('a')).toEqual([]);
    expect(result.total).toBe(0);
  });

  it('links people through chains into one group', () => {
    const result = evaluate([wish('a', 'b'), wish('c', 'b')], {});

    expect(result.groupOf('a').sort()).toEqual(['a', 'b', 'c']);
    expect(result.groupOf('z')).toEqual(['z']);
  });

  it('reports groups larger than the largest room', () => {
    const result = evaluate(
      [wish('a', 'b'), wish('b', 'c')],
      {},
      {
        largestRoom: 2,
      },
    );

    expect(
      result.oversizedGroups.map((g) => g.map((p) => p.id).sort()),
    ).toEqual([['a', 'b', 'c']]);
  });

  it('prefers a mutual link over a one-sided one', () => {
    const result = evaluate(
      [wish('a', 'b'), wish('a', 'c'), wish('c', 'a')],
      {},
    );
    const [b, c] = [people[1]!, people[2]!];

    expect(result.linkTo('a', [b, c])).toEqual({ link: 'mutual', other: c });
    expect(result.linkTo('b', [people[0]!])).toEqual({
      link: 'wishedBy',
      other: people[0],
    });
  });
});
