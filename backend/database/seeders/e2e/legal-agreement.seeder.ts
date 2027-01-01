import { models } from '#core/database/orm.client';
import { LEGAL_AGREEMENT_TYPES } from '@inscriva/common/entities';

/**
 * One version of each agreement, already accepted by the seeded organizations
 * so no test sees the "new version" banner unless it publishes one.
 */
export async function seedE2eLegalAgreements(): Promise<void> {
  const organizations = await models().Organization.select('id', 'name').all();

  for (const type of LEGAL_AGREEMENT_TYPES) {
    const version = await models().LegalDocumentVersion.create({
      type,
      version: 1,
      content: { en: `# ${type}\n\nE2E text.` },
    });

    await models().LegalAgreementAcceptance.createAndCount(
      organizations.map((organization) => ({
        versionId: version.id,
        organizationId: organization.id,
        organizationName: organization.name,
        userName: 'E2E',
      })),
    );
  }
}
