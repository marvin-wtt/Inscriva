import type { LegalAgreementType } from '@inscriva/common/entities';
import { models } from '#core/database/orm.client';

export const LegalAgreementFactory = {
  createVersion: async (type: LegalAgreementType, version = 1) => {
    return models().LegalDocumentVersion.create({
      type,
      version,
      content: { en: `# ${type} v${version}` },
    });
  },
};
