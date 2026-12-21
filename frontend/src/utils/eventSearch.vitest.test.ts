import { describe, expect, it } from 'vitest';
import type { Event } from '@inscriva/common/entities';
import { eventMatches } from '@/utils/eventSearch';

const event = {
  name: { en: 'Summer camp', cs: 'Letní tábor' },
  location: null,
  organizationName: 'Scouts',
} as unknown as Event;

describe('eventMatches', () => {
  it('matches a name in any language, ignoring case and accents', () => {
    expect(eventMatches(event, 'LETNI')).toBe(true);
    expect(eventMatches(event, 'summer')).toBe(true);
  });

  it('matches the organization', () => {
    expect(eventMatches(event, 'scout')).toBe(true);
  });

  it('rejects text found nowhere', () => {
    expect(eventMatches(event, 'winter')).toBe(false);
  });

  it('matches everything for a blank query', () => {
    expect(eventMatches(event, '  ')).toBe(true);
  });
});
