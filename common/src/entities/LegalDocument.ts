import type { Translatable } from './Translatable.js';

export const LEGAL_DOCUMENT_TYPES = [
  'IMPRINT',
  'PRIVACY_POLICY',
  'TERMS_OF_SERVICE',
  'DATA_PROCESSING_AGREEMENT',
] as const;

export type LegalDocumentType = (typeof LEGAL_DOCUMENT_TYPES)[number];

/** The documents an organization accepts on its own behalf. */
export const LEGAL_AGREEMENT_TYPES = [
  'TERMS_OF_SERVICE',
  'DATA_PROCESSING_AGREEMENT',
] as const satisfies readonly LegalDocumentType[];

export type LegalAgreementType = (typeof LEGAL_AGREEMENT_TYPES)[number];

/** One published, immutable version of a legal document. Content is Markdown. */
export interface LegalDocumentVersion {
  id: string;
  type: LegalDocumentType;
  version: number;
  content: Translatable;
  publishedAt: string;
}

export interface LegalDocumentPublishData {
  /** `null` empties the document; an agreement can't be emptied. */
  content: Translatable | null;
}

/**
 * The version ids the user was shown, by type. A type without a published
 * version is left out.
 */
export type LegalAgreementAcceptedVersions = Partial<
  Record<LegalAgreementType, string>
>;

export interface LegalAgreementAcceptData {
  acceptedVersionIds: LegalAgreementAcceptedVersions;
  authorityConfirmed: true;
}
