import { isDeepStrictEqual } from 'node:util';
import { injectable } from 'inversify';
import httpStatus from 'http-status';
import { models } from '#core/database/orm.client';
import ApiError from '#core/router/ApiError';
import type { LegalDocumentVersion } from '#generated/prisma/client.js';
import {
  LEGAL_AGREEMENT_TYPES,
  LEGAL_DOCUMENT_TYPES,
  type LegalDocumentType,
  type Translatable,
} from '@inscriva/common/entities';

const isAgreement = (type: LegalDocumentType) =>
  (LEGAL_AGREEMENT_TYPES as readonly LegalDocumentType[]).includes(type);

/** Newest first. */
const versions = (type: LegalDocumentType) =>
  models()
    .LegalDocumentVersion.where({ type })
    .orderBy((version) => version.version.desc());

/** Legal documents are append-only: the current text is the latest version. */
@injectable()
export class LegalService {
  async getCurrent(
    type: LegalDocumentType,
  ): Promise<LegalDocumentVersion | null> {
    return versions(type).first();
  }

  /** The current version of every published type. */
  async getCurrentVersions(
    types: readonly LegalDocumentType[] = LEGAL_DOCUMENT_TYPES,
  ) {
    const current: LegalDocumentVersion[] = [];
    // One by one: accepting the agreements asks in a transaction.
    for (const type of types) {
      const version = await this.getCurrent(type);
      if (version) {
        current.push(version);
      }
    }

    return current;
  }

  async getVersion(type: LegalDocumentType, id: string) {
    return models().LegalDocumentVersion.where({ id, type }).first();
  }

  async listVersions(type: LegalDocumentType) {
    return versions(type).all();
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

    return models().LegalDocumentVersion.create({
      type,
      version: (current?.version ?? 0) + 1,
      content,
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
