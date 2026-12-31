import type { Scalars } from '@prisma/orm-postgres/components/runtime';
import type { Models } from '#generated/database/contract';

// Prisma marks a string with its maximum length, which plain strings lack.
type Plain<T> = T extends { __charLength: number } | { __varcharLength: number }
  ? string
  : T;

/** A row as a query returns it, without its relations. */
type Row<M> = { [K in keyof Scalars<M>]: Plain<Scalars<M>[K]> };

export type AdminAccessGrant = Row<Models.public_AdminAccessGrant>;
export type AuditLog = Row<Models.public_AuditLog>;
export type Bed = Row<Models.public_Bed>;
export type Chore = Row<Models.public_Chore>;
export type ChoreAssignment = Row<Models.public_ChoreAssignment>;
export type ChoreAssignmentMember =
  Scalars<Models.public_ChoreAssignmentMember>;
export type ChoreSlot = Row<Models.public_ChoreSlot>;
export type Event = Row<Models.public_Event>;
export type EventInvitation = Row<Models.public_EventInvitation>;
export type EventManager = Row<Models.public_EventManager>;
export type EventNote = Row<Models.public_EventNote>;
export type EventRetentionState = Row<Models.public_EventRetentionState>;
export type EventSetting = Row<Models.public_EventSetting>;
export type Expense = Row<Models.public_Expense>;
export type FeaturePause = Row<Models.public_FeaturePause>;
export type File = Row<Models.public_File>;
export type FinanceCategory = Row<Models.public_FinanceCategory>;
export type FinanceFund = Row<Models.public_FinanceFund>;
export type FundTransfer = Row<Models.public_FundTransfer>;
export type Income = Row<Models.public_Income>;
export type InternalField = Row<Models.public_InternalField>;
export type LegalDocumentVersion = Row<Models.public_LegalDocumentVersion>;
export type Message = Row<Models.public_Message>;
export type MessageDelivery = Row<Models.public_MessageDelivery>;
export type MessageTemplate = Row<Models.public_MessageTemplate>;
export type Newsletter = Row<Models.public_Newsletter>;
export type NewsletterManager = Row<Models.public_NewsletterManager>;
export type NewsletterMessage = Row<Models.public_NewsletterMessage>;
export type NewsletterSubscriber = Row<Models.public_NewsletterSubscriber>;
export type Organization = Row<Models.public_Organization>;
export type OrganizationInvitation =
  Scalars<Models.public_OrganizationInvitation>;
export type OrganizationMember = Row<Models.public_OrganizationMember>;
export type Payment = Row<Models.public_Payment>;
export type PaymentCollection = Row<Models.public_PaymentCollection>;
export type PaymentRefund = Row<Models.public_PaymentRefund>;
export type PaymentRequest = Row<Models.public_PaymentRequest>;
export type Payout = Row<Models.public_Payout>;
export type PrivacyNoticeVersion = Row<Models.public_PrivacyNoticeVersion>;
export type ProgramItem = Row<Models.public_ProgramItem>;
export type ProgramPublishedDay = Row<Models.public_ProgramPublishedDay>;
export type Registration = Row<Models.public_Registration>;
export type Room = Row<Models.public_Room>;
export type RoommatePreference = Row<Models.public_RoommatePreference>;
export type Session = Row<Models.public_Session>;
export type TableTemplate = Row<Models.public_TableTemplate>;
export type Task = Row<Models.public_Task>;
export type Token = Row<Models.public_Token>;
export type User = Row<Models.public_User>;
export type UserPasskey = Row<Models.public_UserPasskey>;
export type UserTwoFactor = Row<Models.public_UserTwoFactor>;

export type ConfirmationMode = Event['confirmationMode'];
export type FinanceCategoryKind = FinanceCategory['kind'];
export type OrganizationVerificationStatus = Organization['verificationStatus'];
export const PasskeyChallengeType = {
  REGISTRATION: 'REGISTRATION',
  AUTHENTICATION: 'AUTHENTICATION',
} as const;
export type PasskeyChallengeType =
  (typeof PasskeyChallengeType)[keyof typeof PasskeyChallengeType];
export type PrivacyNoticeScope = PrivacyNoticeVersion['scope'];
export type RegistrationStatus = Registration['status'];
export const TokenType = {
  RESET_PASSWORD: 'RESET_PASSWORD',
  VERIFY_EMAIL: 'VERIFY_EMAIL',
  CHANGE_EMAIL: 'CHANGE_EMAIL',
  TOTP_STEP: 'TOTP_STEP',
  RESEND_VERIFICATION: 'RESEND_VERIFICATION',
} as const;
export type TokenType = (typeof TokenType)[keyof typeof TokenType];
