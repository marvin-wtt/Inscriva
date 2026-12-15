import { describe, expect, it } from 'vitest';
import type { RoommatePreference } from '@inscriva/common/entities';
import type { Roommate } from '@/types/Room';
import { evaluateRoommateWishes, groupLetter } from './roommateWishes';

const person = (id: string, extra: Partial<Roommate> = {}): Roommate => ({
  id,
  name: id.toUpperCase(),
  gender: 'f',
  participant: true,
  ...extra,
});

const wish = (from: string, to: string | null): RoommatePreference => ({
  id: `${from}${to ?? ''}`,
  fromRegistrationId: from,
  toRegistrationId: to,
  answersFingerprint: null,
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
  // A→B, B→C: each wish is judged on its own.
  it.each([
    { rooms: { a: 'r1', b: 'r1', c: 'r1' }, ab: 'met', bc: 'met' },
    { rooms: { a: 'r1', b: 'r1', c: 'r2' }, ab: 'met', bc: 'unmet' },
    { rooms: { a: 'r2', b: 'r1', c: 'r1' }, ab: 'unmet', bc: 'met' },
    { rooms: { b: 'r1', c: 'r1' }, ab: 'pending', bc: 'met' },
  ])('judges a chain per wish: $rooms', ({ rooms, ab, bc }) => {
    const result = evaluate([wish('a', 'b'), wish('b', 'c')], rooms);

    expect(result.wishesOf('a')[0]?.state).toBe(ab);
    expect(result.wishesOf('b')[0]?.state).toBe(bc);
  });

  it('names the room filter that rules a wish out', () => {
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

    expect(result.wishesOf('a').map((w) => [w.state, w.constraint])).toEqual([
      ['impossible', 'gender'],
      ['impossible', 'role'],
    ]);

    const relaxed = evaluateRoommateWishes(
      [wish('a', 'b')],
      mixed,
      new Map(),
      { skipGenderFilter: true, skipRoleFilter: false },
      4,
    );
    expect(relaxed.wishesOf('a')[0]?.state).toBe('pending');
  });

  it('ignores wishes involving people who are not accepted', () => {
    const result = evaluate([wish('a', 'x'), wish('x', 'a')], {});

    expect(result.wishesOf('a')).toEqual([]);
    expect(result.linksOf('a')).toBeUndefined();
    expect(result.total).toBe(0);
  });

  it('ignores the row that marks nothing to link', () => {
    const result = evaluate([wish('a', null), wish('b', 'c')], {});

    expect(result.wishesOf('a')).toEqual([]);
    expect(result.linksOf('a')).toBeUndefined();
    expect(result.total).toBe(1);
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

  it('links people regardless of who made the wish', () => {
    const result = evaluate([wish('a', 'b'), wish('c', 'b')], {});

    expect(
      result
        .linksOf('c')
        ?.group.members.map((p) => p.id)
        .sort(),
    ).toEqual(['a', 'b', 'c']);
  });

  it('keeps a wish no room can meet out of the groups', () => {
    const mixed = [person('a'), person('b', { gender: 'm' })];
    const result = evaluate([wish('a', 'b')], {}, { people: mixed });

    expect(result.linksOf('a')).toBeUndefined();
    expect(result.groups).toEqual([]);
  });

  // A→B, C→B: B's state covers both links, A's and C's only their own.
  it.each([
    { rooms: { a: 'r1', b: 'r1', c: 'r1' }, a: 'together', b: 'together' },
    { rooms: { a: 'r1', b: 'r1', c: 'r2' }, a: 'together', b: 'split' },
    { rooms: { a: 'r1', b: 'r1' }, a: 'together', b: 'pending' },
    { rooms: { a: 'r1', c: 'r1' }, a: 'pending', b: 'pending' },
  ])('judges each person by their direct links: $rooms', ({ rooms, a, b }) => {
    const result = evaluate([wish('a', 'b'), wish('c', 'b')], rooms);

    expect(result.linksOf('a')?.state).toBe(a);
    expect(result.linksOf('b')?.state).toBe(b);
  });

  it('marks both ends of a broken link, whoever made the wish', () => {
    const result = evaluate([wish('a', 'b')], { a: 'r1', b: 'r2' });

    expect(result.linksOf('a')?.state).toBe('split');
    expect(result.linksOf('b')?.state).toBe('split');
    expect(result.linksOf('b')?.partners).toEqual([
      { person: people[0], link: 'wishedBy', state: 'split' },
    ]);
  });

  it('letters groups by their first wish, independent of the beds', () => {
    const later = wish('a', 'b');
    const first = wish('c', 'd');
    later.id = '02';
    first.id = '01';
    const four = [...people, person('d')];

    for (const rooms of [{}, { a: 'r1', c: 'r2' }]) {
      const result = evaluate([later, first], rooms, { people: four });
      expect(result.linksOf('c')?.group.letter).toBe('A');
      expect(result.linksOf('a')?.group.letter).toBe('B');
    }
  });

  it.each([
    [0, 'A'],
    [25, 'Z'],
    [26, 'AA'],
    [27, 'AB'],
    [702, 'AAA'],
  ])('names group %i %s', (index, letter) => {
    expect(groupLetter(index)).toBe(letter);
  });
});
