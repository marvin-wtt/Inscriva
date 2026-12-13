import {
  Organization,
  ORGANIZATION_VERIFICATION_FIELDS,
  OrganizationUpdateData,
  OrganizationVerificationField,
} from '../../entities/index.js';

export function requiresReverification(
  current: Pick<Organization, OrganizationVerificationField>,
  data: OrganizationUpdateData,
): boolean {
  return ORGANIZATION_VERIFICATION_FIELDS.some(
    (field) => data[field] !== undefined && data[field] !== current[field],
  );
}
