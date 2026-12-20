import { isDeepStrictEqual } from 'node:util';
import { injectable } from 'inversify';
import httpStatus from 'http-status';
import { BaseService } from '#core/base/BaseService';
import ApiError from '#core/router/ApiError';
import {
  LEGAL_AGREEMENT_TYPES,
  LEGAL_DOCUMENT_TYPES,
  type LegalDocumentType,
  type Translatable,
} from '@inscriva/common/entities';

const isAgreement = (type: LegalDocumentType) =>
  (LEGAL_AGREEMENT_TYPES as readonly LegalDocumentType[]).includes(type);

/** Legal documents are append-only: the current text is the latest version. */
@injectable()
export class LegalService extends BaseService {
  async getCurrent(type: LegalDocumentType) {
    return this.db.legalDocumentVersion.findFirst({
      where: { type },
      orderBy: { version: 'desc' },
    });
  }

  /** The current version of every published type. */
  async getCurrentVersions(
    types: readonly LegalDocumentType[] = LEGAL_DOCUMENT_TYPES,
  ) {
    const versions = await Promise.all(
      types.map((type) => this.getCurrent(type)),
    );

    return versions.filter((version) => version !== null);
  }

  async getVersion(type: LegalDocumentType, version: number) {
    return this.prisma.legalDocumentVersion.findUnique({
      where: { type_version: { type, version } },
    });
  }

  async listVersions(type: LegalDocumentType) {
    return this.prisma.legalDocumentVersion.findMany({
      where: { type },
      orderBy: { version: 'desc' },
    });
  }

  /**
   * Appends a version; publishing the current text again changes nothing.
   * Markdown is rendered with raw HTML disabled, so it is stored as written.
   * An empty imprint or policy clears it; an agreement can't be emptied.
   */
  async publish(type: LegalDocumentType, text: Translatable | null) {
    if (isAgreement(type) && text === null) {
      throw new ApiError(
        httpStatus.UNPROCESSABLE_ENTITY,
        'An agreement needs content.',
      );
    }

    // An emptied document is stored as an empty version.
    const content = text ?? {};
    const current = await this.getCurrent(type);
    if (current && isDeepStrictEqual(current.content, content)) {
      return current;
    }

    return this.prisma.legalDocumentVersion.create({
      data: { type, version: (current?.version ?? 0) + 1, content },
    });
  }

  async getOverviewCounts() {
    const current = await this.getCurrentVersions();
    const configured = current.filter(
      ({ content }) => Object.keys(content).length > 0,
    ).length;

    return { total: LEGAL_DOCUMENT_TYPES.length, configured };
  }
}
