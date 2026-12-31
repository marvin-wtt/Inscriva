import prisma from '../../client.js';
import { LEGAL_AGREEMENT_TYPES } from '@inscriva/common/entities';

/**
 * One version of each agreement, already accepted by the seeded organizations
 * so no test sees the "new version" banner unless it publishes one.
 */
export async function seedE2eLegalAgreements(): Promise<void> {
  const organizations = await prisma.organization.findMany({
    select: { id: true, name: true },
  });

  for (const type of LEGAL_AGREEMENT_TYPES) {
    const version = await prisma.legalDocumentVersion.create({
      data: { type, version: 1, content: { en: `# ${type}\n\nE2E text.` } },
    });

    await prisma.legalAgreementAcceptance.createMany({
      data: organizations.map((organization) => ({
        versionId: version.id,
        organizationId: organization.id,
        organizationName: organization.name,
        userName: 'E2E',
      })),
    });
  }
}
