import { z, type ZodType } from 'zod';
import { nullableTranslatable } from '#core/validation/helper';
import {
  LEGAL_DOCUMENT_TYPES,
  type LegalDocumentPublishData,
} from '@inscriva/common/entities';

const TypeSchema = z.enum(LEGAL_DOCUMENT_TYPES);

const versions = z.object({
  params: z.object({ type: TypeSchema }),
});

const version = z.object({
  params: z.object({
    type: TypeSchema,
    version: z.coerce.number().int().positive(),
  }),
});

const publish = z.object({
  params: z.object({ type: TypeSchema }),
  body: z.object({
    content: nullableTranslatable(z.string()),
  }) satisfies ZodType<LegalDocumentPublishData>,
});

export default {
  versions,
  version,
  publish,
};
