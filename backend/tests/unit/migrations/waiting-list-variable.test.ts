import { describe, expect, it } from 'vitest';
import { rewriteText } from '../../../prisma/migrations/20261209130000_waiting_list_variable/migration.js';

describe('data migration: waiting_list_variable', () => {
  it.each([
    ['{event.freePlaces} <= 0', '({event.waitingList} = true)'],
    ['{event.freePlaces} < 1', '({event.waitingList} = true)'],
    ['{event.freePlaces} = 0', '({event.waitingList} = true)'],
    ['{event.freePlaces} > 0', '({event.waitingList} = false)'],
    ['{event.freePlaces} >= 1', '({event.waitingList} = false)'],
    [
      'isWaitingList({event.freePlaces}, {country})',
      '({event.waitingList} = true)',
    ],
    ['isWaitingList({event.freePlaces})', '({event.waitingList} = true)'],
    [
      '{age} >= 18 and {event.freePlaces} <= 0',
      '{age} >= 18 and ({event.waitingList} = true)',
    ],
  ])('rewrites %s', (before, after) => {
    expect(rewriteText(before)).toBe(after);
  });

  it.each([
    'Only {event.freePlaces} places left',
    '{event.freePlaces} <= 0.5',
    '{event.freePlaces} > 10',
  ])('leaves %s, which has no equivalent', (text) => {
    expect(rewriteText(text)).toBe(text);
  });
});
