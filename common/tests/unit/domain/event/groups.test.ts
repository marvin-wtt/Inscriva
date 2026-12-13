import { describe, expect, it } from 'vitest';
import {
  eventGroup,
  eventGroupFields,
} from '../../../../src/domain/event/index.js';

describe('eventGroup', () => {
  it('should prefer the selected country', () => {
    expect(eventGroup({ countries: ['de', 'fr'] }, 'FR')).toBe('fr');
  });

  it("should fall back to the event's only country", () => {
    expect(eventGroup({ countries: ['gb'] }, null)).toBe('gb');
    expect(eventGroup({ countries: ['de', 'fr'] }, undefined)).toBeNull();
  });

  it("should ignore a selection the event doesn't run in", () => {
    expect(eventGroup({ countries: ['de'] }, 'at')).toBe('de');
    expect(eventGroup({ countries: ['de', 'fr'] }, 'at')).toBeNull();
  });
});

describe('eventGroupFields', () => {
  const event = {
    organizer: { de: 'Verein', fr: 'Association' },
    contactEmail: { de: 'de@test', fr: 'fr@test' },
    maxParticipants: { de: 10, fr: 10 },
    freePlaces: { de: 3, fr: 0 },
  };

  it('should resolve every field for the country', () => {
    expect(eventGroupFields(event, 'fr')).toEqual({
      organizer: 'Association',
      contactEmail: 'fr@test',
      maxParticipants: 10,
      waitingList: true,
    });
  });

  it('should cover every country without one, but never guess the waiting list', () => {
    expect(eventGroupFields(event, null)).toEqual({
      organizer: 'Verein / Association',
      contactEmail: 'de@test, fr@test',
      maxParticipants: 20,
      waitingList: null,
    });
  });

  it('should treat a country the event has no value for like no country', () => {
    expect(eventGroupFields(event, 'pl')).toMatchObject({
      organizer: 'Verein / Association',
      waitingList: null,
    });
  });
});
