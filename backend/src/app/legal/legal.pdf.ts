import i18n from '#core/i18n/i18n.client';
import { renderMarkdownPdf } from '#utils/markdownPdf';
import { translate } from '@inscriva/common/utils';
import type { AppLocale } from '@inscriva/common/locales';
import type { LegalDocumentVersion } from '#generated/prisma/client.js';

/** The version's text in the locale, `null` for an emptied document. */
export function legalDocumentText(
  version: Pick<LegalDocumentVersion, 'content'>,
  locale: AppLocale,
): string | null {
  return translate(version.content, locale) ?? null;
}

export function legalDocumentFileName(
  version: Pick<LegalDocumentVersion, 'type' | 'version'>,
  locale: AppLocale,
): string {
  const type = version.type.toLowerCase().replaceAll('_', '-');

  return `${type}-v${version.version.toString()}-${locale}.pdf`;
}

export function renderLegalDocumentPdf(
  version: LegalDocumentVersion,
  text: string,
  locale: AppLocale,
): Promise<Buffer> {
  const t = i18n.getFixedT(locale, 'legal');
  const title = t(`document.${version.type}`);
  const versionLine = t('version', {
    version: version.version,
    date: new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: 'UTC',
    }).format(version.publishedAt),
  });

  // As on its page: the imprint only matters as it stands.
  const imprint = version.type === 'IMPRINT';

  return renderMarkdownPdf({
    title,
    subtitle: imprint ? undefined : versionLine,
    footer: imprint ? title : `${title} · ${versionLine}`,
    language: locale,
    markdown: text,
  });
}
