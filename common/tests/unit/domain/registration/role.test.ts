import { describe, expect, it } from 'vitest';
import { PARTICIPANT_ROLE } from '../../../../src/entities/index.js';
import { isParticipant } from '../../../../src/domain/registration/index.js';

describe('isParticipant', () => {
  it('counts participants and registrations without a role', () => {
    expect(isParticipant(PARTICIPANT_ROLE)).toBe(true);
    expect(isParticipant(null)).toBe(true);
    expect(isParticipant(undefined)).toBe(true);
    expect(isParticipant('')).toBe(true);
  });

  it('never counts staff', () => {
    expect(isParticipant('counselor')).toBe(false);
  });
});
