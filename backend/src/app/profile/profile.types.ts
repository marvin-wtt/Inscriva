import type {
  AdminAccessGrant,
  EventManager,
  NewsletterManager,
  OrganizationMember,
  OrganizationVerificationStatus,
  User,
} from '#core/database/models';

interface ProfileOrganizationMembership extends OrganizationMember {
  organization: {
    id: string;
    verificationStatus: OrganizationVerificationStatus;
    events: { id: string }[];
    newsletters: { id: string }[];
  };
}

export interface ProfileUser extends Omit<User, 'password'> {
  eventRoles: EventManager[];
  newsletterManagers: NewsletterManager[];
  organizationMembers: ProfileOrganizationMembership[];
  twoFactor?: { confirmedAt: Date | null } | null;
  /** How many there are. */
  passkeys: number;
  /** How many are unused. */
  recoveryCodes: number;
  adminAccessGrants: AdminAccessGrant[];
}
