import { describe, expect, it } from 'vitest';
import type { Registration } from '@inscriva/common/entities';
import { placesLeftToAccept } from '@/components/event/table/registrationDecision';

const registration = (
  status: Registration['status'],
  group: string,
  role = 'participant',
) =>
  ({
    status,
    group,
    computedData: { role },
  }) as unknown as Registration;

describe('placesLeftToAccept', () => {
  const others = [
    registration('ACCEPTED', 'de'),
    registration('ACCEPTED', 'de', 'counselor'),
    registration('PENDING', 'de'),
    registration('WAITLISTED', 'de'),
    registration('ACCEPTED', 'fr'),
  ];

  it("counts only the group's accepted participants against its limit", () => {
    expect(
      placesLeftToAccept(
        { maxParticipants: { de: 2, fr: 1 } },
        others,
        registration('PENDING', 'de'),
      ),
    ).toBe(1);
  });

  it('counts every group against a limit for the whole event', () => {
    expect(
      placesLeftToAccept(
        { maxParticipants: 2 },
        others,
        registration('PENDING', 'de'),
      ),
    ).toBe(0);
  });

  it('never limits staff', () => {
    expect(
      placesLeftToAccept(
        { maxParticipants: 0 },
        others,
        registration('PENDING', 'de', 'counselor'),
      ),
    ).toBeNull();
  });
});
