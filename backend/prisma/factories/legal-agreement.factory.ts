import type { LegalAgreementType } from '@inscriva/common/entities';
import prisma from '../client.js';

export const LegalAgreementFactory = {
  createVersion: async (type: LegalAgreementType, version = 1) => {
    return prisma.legalDocumentVersion.create({
      data: { type, version, content: { en: `# ${type} v${version}` } },
    });
  },
};
