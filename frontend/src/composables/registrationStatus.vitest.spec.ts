import { describe, expect, it } from 'vitest';
import {
  registrationStatus,
  type RegistrationStatusEvent,
} from './registrationStatus';

const NOW = Date.parse('2026-06-01T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

function event(
  overrides: Partial<RegistrationStatusEvent> = {},
): RegistrationStatusEvent {
  return {
    registrationDataPurgedAt: null,
    organizationVerificationStatus: 'VERIFIED',
    registrationStatus: 'open',
    registrationOpensAt: null,
    registrationClosesAt: null,
    ...overrides,
  };
}

describe('registrationStatus', () => {
  it('reports a deletion before anything else', () => {
    const status = registrationStatus(
      event({
        registrationDataPurgedAt: '2026-05-01T00:00:00Z',
        organizationVerificationStatus: 'PENDING',
      }),
      NOW,
    );

    expect(status.kind).toBe('purged');
  });

  it('reports an unverified organization over an open window', () => {
    const status = registrationStatus(
      event({ organizationVerificationStatus: 'REJECTED' }),
      NOW,
    );

    expect(status.kind).toBe('organizationRejected');
  });

  it('flags an open window only once its close is near', () => {
    const near = new Date(NOW + 2 * DAY).toISOString();
    const far = new Date(NOW + 10 * DAY).toISOString();

    expect(
      registrationStatus(event({ registrationClosesAt: near }), NOW),
    ).toEqual({ kind: 'closes', date: near });
    expect(
      registrationStatus(event({ registrationClosesAt: far }), NOW),
    ).toEqual({ kind: 'open', date: far });
  });

  it('tells a scheduled opening from none at all', () => {
    const opensAt = new Date(NOW + DAY).toISOString();

    expect(
      registrationStatus(
        event({ registrationStatus: 'upcoming', registrationOpensAt: opensAt }),
        NOW,
      ),
    ).toEqual({ kind: 'opens', date: opensAt });
    expect(
      registrationStatus(event({ registrationStatus: 'upcoming' }), NOW).kind,
    ).toBe('unscheduled');
  });
});
