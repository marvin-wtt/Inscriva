import { Identifiable } from './Identifiable.js';
import { Timestamps } from './Timestamps.js';
import { Translatable } from './Translatable.js';
import type { PaymentSettlement } from './Payment.js';
import type { LanguageSkills } from './LanguageSkills.js';
import type { ProofRecords, ProofWordings } from './ProofRecord.js';

export const PARTICIPANT_ROLE = 'participant';

export interface Registration extends Identifiable, Timestamps {
  data: Record<string, unknown>;
  computedData: {
    firstName: string | null;
    lastName: string | null;
    dateOfBirth: string | null;
    emails: string[] | null;
    phoneNumbers: string[] | null;
    role: string | null;
    gender: string | null;
    address: {
      street: string | null;
      city: string | null;
      zipCode: string | null;
      country: string | null;
    };
    languageSkills: LanguageSkills | null;
  };
  customData: Record<string, unknown>;
  // The group, by its country code; the address's own country is in
  // `computedData.address`.
  group: string | null;
  status: 'PENDING' | 'WAITLISTED' | 'ACCEPTED';
  locale: string;
  room?: Translatable | null;
  customFiles?: Record<string, string>;
  /** The questions kept as proof, as shown, by answer path (`kids.0.consent`). */
  proofRecords?: ProofRecords | null;
  /**
   * The wording the registrant's browser showed, stored only where it differs
   * from `proofRecords`. Its presence flags the registration for review.
   */
  displayedProofRecords?: ProofWordings | null;
  /** The files proof texts linked to, as shown, by slot. */
  proofFiles?: Record<string, ProofFile>;
}

export type RegistrationCreateData = Pick<Registration, 'data'> & {
  locale?: string | null;
  group?: string | null;
  displayed?: RegistrationDisplayed | undefined;
};

/**
 * What the form showed. Untrusted and only ever compared with the server's
 * own values, which are what is stored and charged. Each part is optional:
 * what is not sent is not compared (API clients, managers' forms).
 */
export interface RegistrationDisplayed {
  /** `EventDetails.formVersion` when the form was opened. */
  formVersion?: string | undefined;
  /** The wording of the questions kept as proof (`proofWordings`). */
  proof?: ProofWordings | undefined;
  /** The amount due, in minor units of the event currency. Never charged. */
  total?: number | undefined;
  /**
   * `{event.waitingList}` as the form showed it for its group, sent only by
   * a form that reads it (`readsWaitingList`).
   */
  waitingList?: boolean | null | undefined;
}

/** The form changed while it was open; the person starts over. */
export const REGISTRATION_FORM_CHANGED = 'REGISTRATION_FORM_CHANGED';
/** A flagged registration was accepted without confirming the review. */
export const REGISTRATION_REVIEW_REQUIRED = 'REGISTRATION_REVIEW_REQUIRED';
/** Sensitive data was answered without the consent it needs. */
export const REGISTRATION_CONSENT_MISSING = 'REGISTRATION_CONSENT_MISSING';

export type RegistrationUpdateData = Partial<
  Pick<Registration, 'data' | 'status' | 'group'>
> & {
  /** Only the changed fields; the others are kept. `null` removes a field. */
  customData?: Record<string, unknown>;
  customFiles?: Record<string, string | null>;
  /** Required to accept a registration flagged for review. */
  confirmProofMismatch?: boolean;
};

export interface RegistrationUpdateQuery {
  suppressMessage?: boolean | undefined;
}
// Why a registration was deleted — recorded on its audit entry. A fixed set of
// codes rather than free text, so the audit log stays free of personal data.
export const REGISTRATION_DELETE_REASONS = [
  'canceled',
  'declined',
  'duplicate',
  'test_entry',
  'other',
] as const;

export type RegistrationDeleteReason =
  (typeof REGISTRATION_DELETE_REASONS)[number];

export interface RegistrationDeleteQuery {
  suppressMessage?: boolean | undefined;
  reason?: RegistrationDeleteReason | undefined;
  /** Needed while the registration still holds money; see `Payment`. */
  settlement?: PaymentSettlement | undefined;
}

/** A kept copy of a document a proof text linked to. */
export interface ProofFile {
  id: string;
  name: string;
}
