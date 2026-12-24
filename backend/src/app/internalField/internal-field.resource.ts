import type { InternalField as InternalFieldData } from '@inscriva/common/entities';
import { type SpecialCategoryDataKey } from '@inscriva/common/privacy';
import type { InternalField } from '#generated/prisma/client.js';
import { JsonResource } from '#core/resource/JsonResource';

export class InternalFieldResource extends JsonResource<
  InternalField,
  InternalFieldData
> {
  transform(): InternalFieldData {
    const { id, key, label, type, options, privacyCategory, archivedAt } =
      this.data;

    return {
      id,
      key,
      label,
      type,
      options,
      // Stored as text; validated against the catalogue on the way in.
      privacyCategory: privacyCategory as SpecialCategoryDataKey | null,
      archivedAt: archivedAt?.toISOString() ?? null,
    };
  }
}
