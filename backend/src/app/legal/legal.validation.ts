import { z, type ZodType } from 'zod';
import { nullableTranslatable } from '#core/validation/helper';
import { APP_LOCALES } from '@inscriva/common/locales';
import {
  LEGAL_DOCUMENT_TYPES,
  type LegalDocumentPublishData,
} from '@inscriva/common/entities';

const TypeSchema = z.enum(LEGAL_DOCUMENT_TYPES);

const versions = z.object({
  params: z.object({ type: TypeSchema }),
});

const VersionParamsSchema = z.object({
  type: TypeSchema,
  id: z.ulid(),
});

const version = z.object({
  params: VersionParamsSchema,
});

const pdf = z.object({
  params: VersionParamsSchema,
  query: z.object({
    // `de-DE` reads as `de`; only app locales, so each version has five PDFs.
    locale: z
      .string()
      .transform((locale) => locale.toLowerCase().split('-')[0])
      .pipe(z.enum(APP_LOCALES)),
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
  pdf,
  publish,
};
