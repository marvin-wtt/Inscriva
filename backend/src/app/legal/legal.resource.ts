import type { LegalDocumentVersion as PrismaLegalDocumentVersion } from '#generated/prisma/client.js';
import type { LegalDocumentVersion } from '@inscriva/common/entities';
import { JsonResource } from '#core/resource/JsonResource';

export class LegalDocumentVersionResource extends JsonResource<
  PrismaLegalDocumentVersion,
  LegalDocumentVersion
> {
  transform(): LegalDocumentVersion {
    return {
      id: this.data.id,
      type: this.data.type,
      version: this.data.version,
      content: this.data.content,
      publishedAt: this.data.publishedAt.toISOString(),
    };
  }
}
