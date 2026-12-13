import type { Event } from '@inscriva/common/entities';

export type RegistrationStatusKind =
  | 'purged'
  | 'organizationDraft'
  | 'organizationPending'
  | 'organizationRejected'
  | 'open'
  | 'closes'
  | 'opens'
  | 'unscheduled'
  | 'closed';

export interface RegistrationStatus {
  kind: RegistrationStatusKind;
  /** The boundary the status names: closing for open, opening for opens. */
  date: string | null;
}

export type RegistrationStatusEvent = Pick<
  Event,
  | 'registrationDataPurgedAt'
  | 'organizationVerificationStatus'
  | 'registrationStatus'
  | 'registrationOpensAt'
  | 'registrationClosesAt'
>;

const CLOSING_SOON = 3 * 24 * 60 * 60 * 1000;

/**
 * Whether people can sign up, as managers should read it. A deletion closes
 * registration for good (architecture/privacy.md, 8), and an unverified
 * organization refuses it whatever the window says.
 */
export function registrationStatus(
  event: RegistrationStatusEvent,
  now: number = Date.now(),
): RegistrationStatus {
  if (event.registrationDataPurgedAt) {
    return { kind: 'purged', date: null };
  }

  switch (event.organizationVerificationStatus) {
    case 'DRAFT':
      return { kind: 'organizationDraft', date: null };
    case 'PENDING':
      return { kind: 'organizationPending', date: null };
    case 'REJECTED':
      return { kind: 'organizationRejected', date: null };
  }

  if (event.registrationStatus === 'open') {
    const closesAt = event.registrationClosesAt;
    if (closesAt && new Date(closesAt).getTime() - now <= CLOSING_SOON) {
      return { kind: 'closes', date: closesAt };
    }
    return { kind: 'open', date: closesAt };
  }

  if (event.registrationStatus === 'upcoming') {
    return event.registrationOpensAt
      ? { kind: 'opens', date: event.registrationOpensAt }
      : { kind: 'unscheduled', date: null };
  }

  return { kind: 'closed', date: null };
}
