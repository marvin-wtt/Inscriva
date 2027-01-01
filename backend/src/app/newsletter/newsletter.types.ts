import type { Newsletter, Organization } from '#core/database/models';

export interface NewsletterWithOrganization extends Newsletter {
  organization: Pick<Organization, 'id' | 'name' | 'verificationStatus'>;
}
