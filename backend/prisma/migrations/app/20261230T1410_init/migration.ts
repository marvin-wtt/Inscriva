#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/cba26831a46cac3a323274cd7b9f8501ce111704293fbf6565b40a6512c3767d/contract';
import endContract from '../../snapshots/cba26831a46cac3a323274cd7b9f8501ce111704293fbf6565b40a6512c3767d/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  lit,
  primaryKey,
  rawSql,
  sql,
} from '@prisma/orm-postgres/migration';

// Lists are sorted by these names. The database's default collation can be plain
// byte order (the alpine image's is), which puts "Zebra" before "apple" and
// "Ärzte" last; ICU's root collation sorts alphabetically on every install.
// The contract has no notion of collations, so it doesn't show this.
const sortNamesAlphabetically = (table: string) => {
  const collation = `SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = '${table}'
      AND column_name = 'name' AND collation_name = 'und-x-icu'
  ) AS "result"`;

  return rawSql({
    id: `collation.${table}.name`,
    label: `Sort "${table}"."name" alphabetically`,
    operationClass: 'widening',
    target: {
      id: 'postgres',
      details: {
        schema: 'public',
        objectType: 'column',
        name: 'name',
        table,
      },
    },
    precheck: [],
    execute: [
      {
        description: `set the collation of "${table}"."name"`,
        sql: `ALTER TABLE "public"."${table}" ALTER COLUMN "name" TYPE varchar(255) COLLATE "und-x-icu"`,
      },
    ],
    postcheck: [
      {
        description: `verify the collation of "${table}"."name"`,
        sql: collation,
      },
    ],
  });
};

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'AdminAccessScope',
        members: ['event', 'newsletter', 'organization'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'ChoreAssignmentStatus',
        members: ['PLANNED', 'DONE', 'CANCELLED'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'ChoreEffort',
        members: ['LIGHT', 'NORMAL', 'HEAVY'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'ChoreEligibility',
        members: ['PARTICIPANTS', 'STAFF', 'EVERYONE'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'ChoreMemberRole',
        members: ['MEMBER', 'SUPERVISOR'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'ChoreRotationUnit',
        members: ['PERSON', 'ROOM'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'ConfirmationMode',
        members: ['AUTOMATIC', 'MANUAL'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'EventRetentionDeadlineKind',
        members: ['sensitive', 'registrations'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'ExpenseType',
        members: ['EXPENSE', 'REFUND'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'FinanceCategoryKind',
        members: ['EXPENSE', 'INCOME'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'FinanceFundKind',
        members: ['CASH', 'ACCOUNT'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'InternalFieldType',
        members: ['CHECKBOX', 'TEXT', 'CHOICE', 'NUMBER', 'DATE', 'FILE'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'JobStatus',
        members: ['PENDING', 'RUNNING', 'COMPLETED', 'FAILED'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'LegalDocumentType',
        members: ['IMPRINT', 'PRIVACY_POLICY', 'TERMS_OF_SERVICE', 'DATA_PROCESSING_AGREEMENT'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'OrganizationVerificationStatus',
        members: ['DRAFT', 'PENDING', 'VERIFIED', 'REJECTED'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'PasskeyChallengeType',
        members: ['REGISTRATION', 'AUTHENTICATION'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'PaymentDueRule',
        members: ['AFTER_REQUEST', 'FIXED_DATE', 'BEFORE_START'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'PaymentMethod',
        members: ['BANK_TRANSFER', 'CASH', 'OTHER'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'PaymentRefundStatus',
        members: ['REFUNDED'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'PaymentSettlement',
        members: ['RETAINED'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'PaymentSource',
        members: ['MANUAL'],
      }),
      this.createNativeEnumType({ schema: 'public', typeName: 'PaymentStatus', members: ['PAID'] }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'PayoutDirection',
        members: ['OUT', 'IN'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'PrivacyNoticeScope',
        members: ['ORGANIZATION', 'EVENT'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'RegistrationStatus',
        members: ['ACCEPTED', 'PENDING', 'WAITLISTED'],
      }),
      this.createNativeEnumType({ schema: 'public', typeName: 'Role', members: ['USER', 'ADMIN'] }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'TokenType',
        members: [
          'RESET_PASSWORD',
          'VERIFY_EMAIL',
          'CHANGE_EMAIL',
          'TOTP_STEP',
          'RESEND_VERIFICATION',
        ],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'UploadStatus',
        members: ['PENDING', 'READY'],
      }),
      this.createTable({
        schema: 'public',
        table: 'admin_access_grants',
        columns: [
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('ended_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('expires_at', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('reason', 'character varying(500)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 500 } },
          }),
          col('scope', '"AdminAccessScope"', {
            notNull: true,
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'AdminAccessScope' } },
          }),
          col('scope_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('user_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'audit_deleted_users',
        columns: [
          col('deleted_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('name', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'audit_logs',
        columns: [
          col('action', 'character varying(64)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 64 } },
          }),
          col('actor_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('details', 'jsonb', {
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.AuditDetails' },
            },
          }),
          col('entity_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('entity_type', 'character varying(64)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 64 } },
          }),
          col('event_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'beds',
        columns: [
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('registration_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('room_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'chore_assignment_members',
        columns: [
          col('chore_assignment_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('missed', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('registration_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('role', '"ChoreMemberRole"', {
            notNull: true,
            default: lit('MEMBER'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'ChoreMemberRole' } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'chore_assignments',
        columns: [
          col('batch_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('chore_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('date', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('headcount', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('note', 'character varying(500)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 500 } },
          }),
          col('rotation_unit', '"ChoreRotationUnit"', {
            notNull: true,
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'ChoreRotationUnit' } },
          }),
          col('slot', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('slot_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('status', '"ChoreAssignmentStatus"', {
            notNull: true,
            default: lit('PLANNED'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'ChoreAssignmentStatus' } },
          }),
          col('supervisor_count', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'chore_slots',
        columns: [
          col('chore_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('effort', '"ChoreEffort"', {
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'ChoreEffort' } },
          }),
          col('headcount', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('name', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.Translatable' },
            },
          }),
          col('sort_order', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('supervisor_count', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'chores',
        columns: [
          col('balance_groups', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('default_count', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('default_rotation_unit', '"ChoreRotationUnit"', {
            notNull: true,
            default: lit('PERSON'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'ChoreRotationUnit' } },
          }),
          col('effort', '"ChoreEffort"', {
            notNull: true,
            default: lit('NORMAL'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'ChoreEffort' } },
          }),
          col('eligibility', '"ChoreEligibility"', {
            notNull: true,
            default: lit('PARTICIPANTS'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'ChoreEligibility' } },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('name', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.Translatable' },
            },
          }),
          col('sort_order', 'int4', {
            notNull: true,
            default: lit(999),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('supervisor_count', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'event_finances',
        columns: [
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('income_number_prefix', 'character varying(8)', {
            notNull: true,
            default: lit('I'),
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 8 } },
          }),
          col('last_income_number', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('last_payout_number', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('last_receipt_number', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('last_reference_number', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('last_transfer_number', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('locked_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('payout_number_prefix', 'character varying(8)', {
            notNull: true,
            default: lit('P'),
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 8 } },
          }),
          col('reference_code', 'character(4)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 4 } },
          }),
          col('transfer_number_prefix', 'character varying(8)', {
            notNull: true,
            default: lit('T'),
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 8 } },
          }),
        ],
        constraints: [primaryKey(['event_id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'event_manager_invitations',
        columns: [
          col('email', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'event_managers',
        columns: [
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('expires_at', 'timestamp(0)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 0 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('invitation_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('role', 'character varying(50)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 50 } },
          }),
          col('user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'event_notes',
        columns: [
          col('body', 'jsonb', {
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.Translatable' },
            },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('group', 'character varying(2)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 2 } },
          }),
          col('icon', 'character varying(64)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 64 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('pinned', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('title', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.Translatable' },
            },
          }),
          col('updated_at', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('updated_by_user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'event_retention_states',
        columns: [
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('kind', '"EventRetentionDeadlineKind"', {
            notNull: true,
            codecRef: {
              codecId: 'pg/enum@1',
              typeParams: { typeName: 'EventRetentionDeadlineKind' },
            },
          }),
          col('postpone_reason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('postponed_at', 'timestamp(0)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 0 } },
          }),
          col('postponed_by_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('postponed_until', 'character(10)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 10 } },
          }),
          col('reminded_for', 'character(10)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 10 } },
          }),
          col('reminded_stage', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('updated_at', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'event_settings',
        columns: [
          col('data', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'Record<string, unknown>' },
            },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('key', 'character varying(100)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 100 } },
          }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'events',
        columns: [
          col('archived_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('confirmation_mode', '"ConfirmationMode"', {
            notNull: true,
            default: lit('AUTOMATIC'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'ConfirmationMode' } },
          }),
          col('contact_email', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.PerGroup<string>' },
            },
          }),
          col('countries', 'jsonb', {
            notNull: true,
            codecRef: { codecId: 'typed/json@1', typeParams: { tsType: 'string[]' } },
          }),
          col('created_at', 'timestamp(3)', {
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('currency', 'character(3)', {
            notNull: true,
            default: lit('EUR'),
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 3 } },
          }),
          col('end_at', 'timestamp(0)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 0 } },
          }),
          col('form', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'Record<string, unknown>' },
            },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('listed', 'bool', { notNull: true, codecRef: { codecId: 'pg/bool@1' } }),
          col('location', 'jsonb', {
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.Translatable' },
            },
          }),
          col('max_age', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('max_participants', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.PerGroup<number>' },
            },
          }),
          col('min_age', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.Translatable' },
            },
          }),
          col('organization_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('organizer', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.PerGroup<string>' },
            },
          }),
          col('price', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.PerGroup<number>' },
            },
          }),
          col('registration_closes_at', 'timestamp(0)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 0 } },
          }),
          col('registration_data_purged_at', 'timestamp(0)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 0 } },
          }),
          col('registration_opens_at', 'timestamp(0)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 0 } },
          }),
          col('sensitive_data_cleared_at', 'timestamp(0)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 0 } },
          }),
          col('sensitive_data_purged_at', 'timestamp(0)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 0 } },
          }),
          col('start_at', 'timestamp(0)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 0 } },
          }),
          col('themes', 'jsonb', {
            notNull: true,
            default: lit({}),
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'Record<string, unknown>' },
            },
          }),
          col('timezone', 'character varying(64)', {
            notNull: true,
            default: lit('Europe/Berlin'),
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 64 } },
          }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'expenses',
        columns: [
          col('amount', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('category_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('created_by_user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('date', 'character(10)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 10 } },
          }),
          col('description', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('fund_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('original_amount', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('original_currency', 'character(3)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 3 } },
          }),
          col('paid_by_name', 'character varying(255)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('paid_by_user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('paid_on', 'character(10)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 10 } },
          }),
          col('receipt_number', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('type', '"ExpenseType"', {
            notNull: true,
            default: lit('EXPENSE'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'ExpenseType' } },
          }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('vendor', 'character varying(255)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'feature_pauses',
        columns: [
          col('feature', 'character varying(64)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 64 } },
          }),
          col('note', 'jsonb', {
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.Translatable' },
            },
          }),
          col('paused_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('paused_by_user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['feature'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'files',
        columns: [
          col('access_level', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('encryption', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('event_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('expense_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('field', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('fund_transfer_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('group', 'character varying(2)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 2 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('income_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('locale', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('message_delivery_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('message_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('message_template_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('newsletter_message_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('original_name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('payout_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('registration_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('size', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('storage_location', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('upload_status', '"UploadStatus"', {
            notNull: true,
            default: lit('READY'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'UploadStatus' } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'finance_categories',
        columns: [
          col('archived_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('caption', 'jsonb', {
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.Translatable' },
            },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('kind', '"FinanceCategoryKind"', {
            notNull: true,
            default: lit('EXPENSE'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'FinanceCategoryKind' } },
          }),
          col('name', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.Translatable' },
            },
          }),
          col('parent_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('position', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'finance_fee_funds',
        columns: [
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('fund_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('group', 'character varying(2)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 2 } },
          }),
        ],
        constraints: [primaryKey(['event_id', 'group'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'finance_funds',
        columns: [
          col('archived_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('bank_account_holder', 'character varying(255)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('bank_bic', 'character varying(11)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 11 } },
          }),
          col('bank_iban', 'character varying(34)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 34 } },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('kind', '"FinanceFundKind"', {
            notNull: true,
            default: lit('ACCOUNT'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'FinanceFundKind' } },
          }),
          col('name', 'jsonb', { notNull: true, codecRef: { codecId: 'pg/jsonb@1' } }),
          col('opening_balance', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('position', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'fund_transfers',
        columns: [
          col('amount', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('created_by_user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('from_fund_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('locale', 'character varying(10)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 10 } },
          }),
          col('note', 'character varying(255)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('number', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('to_fund_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('transferred_on', 'character(10)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 10 } },
          }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'incomes',
        columns: [
          col('amount', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('category_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('created_by_user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('description', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('fund_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('number', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('original_amount', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('original_currency', 'character(3)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 3 } },
          }),
          col('payer_name', 'character varying(255)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('received_on', 'character(10)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 10 } },
          }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'internal_fields',
        columns: [
          col('archived_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('key', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('label', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.Translatable' },
            },
          }),
          col('options', 'jsonb', {
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.InternalFieldOptions' },
            },
          }),
          col('privacy_category', 'character varying(32)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 32 } },
          }),
          col('type', '"InternalFieldType"', {
            notNull: true,
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'InternalFieldType' } },
          }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'job_rate_limits',
        columns: [
          col('queue', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('refilled_at', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('tokens', 'float8', { notNull: true, codecRef: { codecId: 'pg/float8@1' } }),
        ],
        constraints: [primaryKey(['queue'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'jobs',
        columns: [
          col('attempts', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('error', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('finished_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('name', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('payload', 'jsonb', { notNull: true, codecRef: { codecId: 'pg/jsonb@1' } }),
          col('priority', 'int2', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/int2@1' },
          }),
          col('queue', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('reserved_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('run_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('status', '"JobStatus"', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'JobStatus' } },
          }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'legal_agreement_acceptances',
        columns: [
          col('accepted_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('organization_deleted_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('organization_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('organization_name', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('user_name', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('version_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'legal_document_versions',
        columns: [
          col('content', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.Translatable' },
            },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('published_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('type', '"LegalDocumentType"', {
            notNull: true,
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'LegalDocumentType' } },
          }),
          col('version', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'message_deliveries',
        columns: [
          col('batch_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('bcc', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('body', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('bounce_correlation_id', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('bounce_reason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('bounced_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('cc', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('message_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('message_template_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('priority', 'text', {
            notNull: true,
            default: lit('normal'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('registration_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('reply_to', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('subject', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('to', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'message_templates',
        columns: [
          col('body', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('group', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('paused', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('priority', 'text', {
            notNull: true,
            default: lit('normal'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('reply_to', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('subject', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('trigger', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'messages',
        columns: [
          col('body', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('priority', 'text', {
            notNull: true,
            default: lit('normal'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('reply_to', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('sent_by_user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('subject', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'newsletter_managers',
        columns: [
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('newsletter_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('role', 'character varying(50)', {
            notNull: true,
            default: lit('OWNER'),
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 50 } },
          }),
          col('user_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'newsletter_messages',
        columns: [
          col('body', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('newsletter_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('recipient_count', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('sent_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('sent_by_user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('subject', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'newsletter_subscribers',
        columns: [
          col('confirmation_sent_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('confirmation_token', 'character(64)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 64 } },
          }),
          col('confirmed_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('consented_at', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('email', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('locale', 'character varying(5)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 5 } },
          }),
          col('name', 'character varying(255)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('newsletter_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('subscribed_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('unsubscribe_token', 'character(64)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 64 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'newsletters',
        columns: [
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('name', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('organization_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('public_signup', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('reply_to', 'character varying(255)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'organization_invitations',
        columns: [
          col('email', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('organization_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'organization_members',
        columns: [
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('invitation_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('organization_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('role', 'character varying(50)', {
            notNull: true,
            default: lit('MEMBER'),
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 50 } },
          }),
          col('user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'organizations',
        columns: [
          col('address_city', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('address_street', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('address_zip_code', 'character varying(20)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 20 } },
          }),
          col('contact_email', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('country', 'character(2)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 2 } },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('name', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('phone', 'character varying(50)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 50 } },
          }),
          col('registration_number', 'character varying(100)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 100 } },
          }),
          col('review_note', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('reviewed_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('reviewed_by_user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('submitted_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('verification_note', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('verification_status', '"OrganizationVerificationStatus"', {
            notNull: true,
            default: lit('DRAFT'),
            codecRef: {
              codecId: 'pg/enum@1',
              typeParams: { typeName: 'OrganizationVerificationStatus' },
            },
          }),
          col('website', 'character varying(255)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'passkey_challenges',
        columns: [
          col('challenge', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('expires_at', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('session_hash', 'character(64)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 64 } },
          }),
          col('type', '"PasskeyChallengeType"', {
            notNull: true,
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'PasskeyChallengeType' } },
          }),
          col('user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'payment_collections',
        columns: [
          col('auto_reminders_since', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('auto_requests', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('due_date', 'character(10)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 10 } },
          }),
          col('due_days', 'int2', {
            notNull: true,
            default: lit(14),
            codecRef: { codecId: 'pg/int2@1' },
          }),
          col('due_rule', '"PaymentDueRule"', {
            notNull: true,
            default: lit('AFTER_REQUEST'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'PaymentDueRule' } },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('max_reminders', 'int2', {
            notNull: true,
            default: lit(2),
            codecRef: { codecId: 'pg/int2@1' },
          }),
          col('methods', 'jsonb', {
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.PaymentOptionKind[]' },
            },
          }),
          col('min_due_days', 'int2', {
            notNull: true,
            default: lit(7),
            codecRef: { codecId: 'pg/int2@1' },
          }),
          col('reference_text', 'character varying(40)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 40 } },
          }),
          col('reminder_after_days', 'int2', {
            notNull: true,
            default: lit(3),
            codecRef: { codecId: 'pg/int2@1' },
          }),
          col('reminder_interval_days', 'int2', {
            notNull: true,
            default: lit(7),
            codecRef: { codecId: 'pg/int2@1' },
          }),
        ],
        constraints: [primaryKey(['event_id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'payment_refunds',
        columns: [
          col('amount', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('amount_due_reduction', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('created_by_user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('payment_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('reason', 'character varying(255)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('refunded_on', 'character(10)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 10 } },
          }),
          col('status', '"PaymentRefundStatus"', {
            notNull: true,
            default: lit('REFUNDED'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'PaymentRefundStatus' } },
          }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'payment_requests',
        columns: [
          col('amount', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('asked_total', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('created_by_user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('due_on', 'character(10)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 10 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('registration_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('reminded_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('reminder_count', 'int2', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int2@1' },
          }),
          col('requested_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'payments',
        columns: [
          col('amount', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('created_by_user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('currency', 'character(3)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 3 } },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('fund_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('method', '"PaymentMethod"', {
            notNull: true,
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'PaymentMethod' } },
          }),
          col('note', 'character varying(255)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('paid_on', 'character(10)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 10 } },
          }),
          col('payer_name', 'character varying(255)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('registration_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('registration_ref', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('settlement', '"PaymentSettlement"', {
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'PaymentSettlement' } },
          }),
          col('source', '"PaymentSource"', {
            notNull: true,
            default: lit('MANUAL'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'PaymentSource' } },
          }),
          col('status', '"PaymentStatus"', {
            notNull: true,
            default: lit('PAID'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'PaymentStatus' } },
          }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'payouts',
        columns: [
          col('amount', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('bank_account_holder', 'character varying(255)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('bank_bic', 'character varying(11)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 11 } },
          }),
          col('bank_iban', 'character varying(34)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 34 } },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('created_by_user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('direction', '"PayoutDirection"', {
            notNull: true,
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'PayoutDirection' } },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('fund_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('note', 'character varying(255)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('number', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('paid_on', 'character(10)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 10 } },
          }),
          col('recipient_name', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('recipient_user_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('signature', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('signed_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('statement', 'jsonb', { notNull: true, codecRef: { codecId: 'pg/jsonb@1' } }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'privacy_notice_versions',
        columns: [
          col('content', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.PrivacyNoticeContent' },
            },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('published_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('scope', '"PrivacyNoticeScope"', {
            notNull: true,
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'PrivacyNoticeScope' } },
          }),
          col('scope_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('version', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'program_items',
        columns: [
          col('color', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('date', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('description', 'jsonb', {
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.Translatable' },
            },
          }),
          col('duration', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('location', 'jsonb', {
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.Translatable' },
            },
          }),
          col('notes', 'jsonb', {
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.Translatable' },
            },
          }),
          col('plan', 'text', {
            notNull: true,
            default: lit('both'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('time', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('title', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.Translatable' },
            },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'program_published_days',
        columns: [
          col('date', 'character(10)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 10 } },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('plan', 'text', {
            notNull: true,
            default: lit('both'),
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'registrations',
        columns: [
          col('amount_due_adjusted_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('amount_due_note', 'character varying(255)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('amount_due_override', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('city', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('country', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('currency', 'character(3)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 3 } },
          }),
          col('custom_data', 'jsonb', {
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'Record<string, unknown>' },
            },
          }),
          col('data', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'Record<string, unknown>' },
            },
          }),
          col('date_of_birth', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('displayed_proof_records', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('emails', 'jsonb', {
            codecRef: { codecId: 'typed/json@1', typeParams: { tsType: 'string[]' } },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('event_privacy_notice_version_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('first_name', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('gender', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('group', 'character varying(2)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 2 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('language_skills', 'jsonb', {
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.LanguageSkills' },
            },
          }),
          col('last_name', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('locale', 'character varying(5)', {
            notNull: true,
            default: lit('en-GB'),
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 5 } },
          }),
          col('newsletter_consent', 'bool', { codecRef: { codecId: 'pg/bool@1' } }),
          col('organization_privacy_notice_version_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('payment_reference', 'character varying(16)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 16 } },
          }),
          col('phone_numbers', 'jsonb', {
            codecRef: { codecId: 'typed/json@1', typeParams: { tsType: 'string[]' } },
          }),
          col('platform_privacy_policy_version_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('proof_records', 'jsonb', {
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'Record<string, unknown>' },
            },
          }),
          col('quoted_amount', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('role', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('status', '"RegistrationStatus"', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'RegistrationStatus' } },
          }),
          col('street', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('zip_code', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'roommate_preferences',
        columns: [
          col('answers_fingerprint', 'character(64)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 64 } },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('from_registration_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('to_registration_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'rooms',
        columns: [
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('name', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'PrismaJson.Translatable' },
            },
          }),
          col('sort_order', 'int4', {
            notNull: true,
            default: lit(999),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'scheduled_job_runs',
        columns: [
          col('name', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('run_at', 'timestamp(0)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 0 } },
          }),
        ],
        constraints: [primaryKey(['name', 'run_at'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'sessions',
        columns: [
          col('authenticated_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('last_used_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('remember', 'bool', { notNull: true, codecRef: { codecId: 'pg/bool@1' } }),
          col('second_factor', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('started_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('token_hash', 'character(64)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 64 } },
          }),
          col('user_agent', 'character varying(255)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('user_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'table_templates',
        columns: [
          col('data', 'jsonb', {
            notNull: true,
            codecRef: {
              codecId: 'typed/json@1',
              typeParams: { tsType: 'Record<string, unknown>' },
            },
          }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'tasks',
        columns: [
          col('assignee_id', 'character(26)', {
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('completed', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('due_date', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('event_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('reminder_sent_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'tokens',
        columns: [
          col('blacklisted', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('email', 'character varying(255)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('expires_at', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('token_hash', 'character(64)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 64 } },
          }),
          col('type', '"TokenType"', {
            notNull: true,
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'TokenType' } },
          }),
          col('user_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'two_factor_recovery_codes',
        columns: [
          col('code', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('used_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('user_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'user_passkeys',
        columns: [
          col('backed_up', 'bool', { notNull: true, codecRef: { codecId: 'pg/bool@1' } }),
          col('counter', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('credential_id', 'character varying(512)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 512 } },
          }),
          col('device_type', 'character varying(32)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 32 } },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('last_used_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('name', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('public_key', 'bytea', { notNull: true, codecRef: { codecId: 'pg/bytea@1' } }),
          col('transports', 'jsonb', {
            codecRef: { codecId: 'typed/json@1', typeParams: { tsType: 'string[]' } },
          }),
          col('user_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'user_two_factor',
        columns: [
          col('confirmed_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('failed_attempts', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('last_used_step', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('locked_until', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('secret', 'character varying(128)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 128 } },
          }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('user_id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
        ],
        constraints: [primaryKey(['user_id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'users',
        columns: [
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('email', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('email_verified', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'character(26)', {
            notNull: true,
            codecRef: { codecId: 'sql/char@1', typeParams: { length: 26 } },
          }),
          col('last_seen', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('locale', 'character varying(5)', {
            notNull: true,
            default: lit('en-GB'),
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 5 } },
          }),
          col('locked', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('name', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('password', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('role', '"Role"', {
            notNull: true,
            default: lit('USER'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'Role' } },
          }),
          col('updated_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'admin_access_grants',
        index: 'admin_access_grants_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'admin_access_grants',
        index: 'admin_access_grants_scope_scope_id_created_at_idx',
        columns: ['scope', 'scope_id', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'admin_access_grants',
        index: 'admin_access_grants_user_id_scope_scope_id_expires_at_idx',
        columns: ['user_id', 'scope', 'scope_id', 'expires_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_deleted_users',
        index: 'audit_deleted_users_deleted_at_idx',
        columns: ['deleted_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_logs',
        index: 'audit_logs_actor_id_idx',
        columns: ['actor_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_logs',
        index: 'audit_logs_entity_type_entity_id_created_at_idx',
        columns: ['entity_type', 'entity_id', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_logs',
        index: 'audit_logs_event_id_created_at_idx',
        columns: ['event_id', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_logs',
        index: 'audit_logs_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'beds',
        index: 'beds_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'beds',
        index: 'beds_registration_id_key',
        columns: ['registration_id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'beds',
        index: 'beds_room_id_idx',
        columns: ['room_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'chore_assignment_members',
        index: 'chore_assignment_members_chore_assignment_id_registration_i_key',
        columns: ['chore_assignment_id', 'registration_id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'chore_assignment_members',
        index: 'chore_assignment_members_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'chore_assignment_members',
        index: 'chore_assignment_members_registration_id_idx',
        columns: ['registration_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'chore_assignments',
        index: 'chore_assignments_batch_id_idx',
        columns: ['batch_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'chore_assignments',
        index: 'chore_assignments_chore_id_idx',
        columns: ['chore_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'chore_assignments',
        index: 'chore_assignments_event_id_idx',
        columns: ['event_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'chore_assignments',
        index: 'chore_assignments_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'chore_assignments',
        index: 'chore_assignments_slot_id_idx',
        columns: ['slot_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'chore_slots',
        index: 'chore_slots_chore_id_idx',
        columns: ['chore_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'chore_slots',
        index: 'chore_slots_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'chores',
        index: 'chores_event_id_idx',
        columns: ['event_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'chores',
        index: 'chores_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'event_finances',
        index: 'event_finances_reference_code_key',
        columns: ['reference_code'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'event_manager_invitations',
        index: 'event_manager_invitations_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'event_managers',
        index: 'event_managers_event_id_idx',
        columns: ['event_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'event_managers',
        index: 'event_managers_event_id_user_id_key',
        columns: ['event_id', 'user_id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'event_managers',
        index: 'event_managers_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'event_managers',
        index: 'event_managers_invitation_id_idx',
        columns: ['invitation_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'event_managers',
        index: 'event_managers_user_id_idx',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'event_notes',
        index: 'event_notes_event_id_idx',
        columns: ['event_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'event_notes',
        index: 'event_notes_updated_by_user_id_idx',
        columns: ['updated_by_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'event_retention_states',
        index: 'event_retention_states_event_id_kind_key',
        columns: ['event_id', 'kind'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'event_retention_states',
        index: 'event_retention_states_postponed_by_id_idx',
        columns: ['postponed_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'event_settings',
        index: 'event_settings_event_id_key_key',
        columns: ['event_id', 'key'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'event_settings',
        index: 'event_settings_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'events',
        index: 'events_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'events',
        index: 'events_organization_id_idx',
        columns: ['organization_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'expenses',
        index: 'expenses_category_id_idx',
        columns: ['category_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'expenses',
        index: 'expenses_created_by_user_id_idx',
        columns: ['created_by_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'expenses',
        index: 'expenses_event_id_receipt_number_key',
        columns: ['event_id', 'receipt_number'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'expenses',
        index: 'expenses_fund_id_idx',
        columns: ['fund_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'expenses',
        index: 'expenses_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'expenses',
        index: 'expenses_paid_by_user_id_idx',
        columns: ['paid_by_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'feature_pauses',
        index: 'feature_pauses_paused_by_user_id_idx',
        columns: ['paused_by_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'files',
        index: 'files_event_id_idx',
        columns: ['event_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'files',
        index: 'files_expense_id_idx',
        columns: ['expense_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'files',
        index: 'files_fund_transfer_id_idx',
        columns: ['fund_transfer_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'files',
        index: 'files_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'files',
        index: 'files_income_id_idx',
        columns: ['income_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'files',
        index: 'files_message_delivery_id_idx',
        columns: ['message_delivery_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'files',
        index: 'files_message_id_idx',
        columns: ['message_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'files',
        index: 'files_message_template_id_idx',
        columns: ['message_template_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'files',
        index: 'files_newsletter_message_id_idx',
        columns: ['newsletter_message_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'files',
        index: 'files_payout_id_idx',
        columns: ['payout_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'files',
        index: 'files_registration_id_idx',
        columns: ['registration_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'finance_categories',
        index: 'finance_categories_event_id_idx',
        columns: ['event_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'finance_categories',
        index: 'finance_categories_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'finance_categories',
        index: 'finance_categories_parent_id_idx',
        columns: ['parent_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'finance_fee_funds',
        index: 'finance_fee_funds_fund_id_idx',
        columns: ['fund_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'finance_funds',
        index: 'finance_funds_event_id_idx',
        columns: ['event_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'finance_funds',
        index: 'finance_funds_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'fund_transfers',
        index: 'fund_transfers_created_by_user_id_idx',
        columns: ['created_by_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'fund_transfers',
        index: 'fund_transfers_event_id_number_key',
        columns: ['event_id', 'number'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'fund_transfers',
        index: 'fund_transfers_from_fund_id_idx',
        columns: ['from_fund_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'fund_transfers',
        index: 'fund_transfers_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'fund_transfers',
        index: 'fund_transfers_to_fund_id_idx',
        columns: ['to_fund_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'incomes',
        index: 'incomes_category_id_idx',
        columns: ['category_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'incomes',
        index: 'incomes_created_by_user_id_idx',
        columns: ['created_by_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'incomes',
        index: 'incomes_event_id_number_key',
        columns: ['event_id', 'number'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'incomes',
        index: 'incomes_fund_id_idx',
        columns: ['fund_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'incomes',
        index: 'incomes_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'internal_fields',
        index: 'internal_fields_event_id_key_key',
        columns: ['event_id', 'key'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'internal_fields',
        index: 'internal_fields_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'job_rate_limits',
        index: 'job_rate_limits_queue_key',
        columns: ['queue'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'jobs',
        index: 'jobs_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'jobs',
        index: 'jobs_status_run_at_idx',
        columns: ['status', 'run_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'legal_agreement_acceptances',
        index: 'legal_agreement_acceptances_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'legal_agreement_acceptances',
        index: 'legal_agreement_acceptances_organization_deleted_at_idx',
        columns: ['organization_deleted_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'legal_agreement_acceptances',
        index: 'legal_agreement_acceptances_organization_id_idx',
        columns: ['organization_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'legal_agreement_acceptances',
        index: 'legal_agreement_acceptances_user_id_idx',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'legal_agreement_acceptances',
        index: 'legal_agreement_acceptances_version_id_idx',
        columns: ['version_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'legal_document_versions',
        index: 'legal_document_versions_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'legal_document_versions',
        index: 'legal_document_versions_type_version_key',
        columns: ['type', 'version'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'message_deliveries',
        index: 'message_deliveries_bounce_correlation_id_key',
        columns: ['bounce_correlation_id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'message_deliveries',
        index: 'message_deliveries_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'message_deliveries',
        index: 'message_deliveries_message_id_idx',
        columns: ['message_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'message_deliveries',
        index: 'message_deliveries_message_template_id_idx',
        columns: ['message_template_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'message_deliveries',
        index: 'message_deliveries_registration_id_idx',
        columns: ['registration_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'message_templates',
        index: 'message_templates_event_id_idx',
        columns: ['event_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'message_templates',
        index: 'message_templates_group_trigger_event_id_key',
        columns: ['group', 'trigger', 'event_id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'message_templates',
        index: 'message_templates_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'messages',
        index: 'messages_event_id_idx',
        columns: ['event_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'messages',
        index: 'messages_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'messages',
        index: 'messages_sent_by_user_id_idx',
        columns: ['sent_by_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'newsletter_managers',
        index: 'newsletter_managers_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'newsletter_managers',
        index: 'newsletter_managers_newsletter_id_idx',
        columns: ['newsletter_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'newsletter_managers',
        index: 'newsletter_managers_newsletter_id_user_id_key',
        columns: ['newsletter_id', 'user_id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'newsletter_managers',
        index: 'newsletter_managers_user_id_idx',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'newsletter_messages',
        index: 'newsletter_messages_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'newsletter_messages',
        index: 'newsletter_messages_newsletter_id_idx',
        columns: ['newsletter_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'newsletter_messages',
        index: 'newsletter_messages_sent_by_user_id_idx',
        columns: ['sent_by_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'newsletter_subscribers',
        index: 'newsletter_subscribers_confirmation_token_key',
        columns: ['confirmation_token'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'newsletter_subscribers',
        index: 'newsletter_subscribers_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'newsletter_subscribers',
        index: 'newsletter_subscribers_newsletter_id_confirmed_at_idx',
        columns: ['newsletter_id', 'confirmed_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'newsletter_subscribers',
        index: 'newsletter_subscribers_newsletter_id_email_key',
        columns: ['newsletter_id', 'email'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'newsletter_subscribers',
        index: 'newsletter_subscribers_newsletter_id_idx',
        columns: ['newsletter_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'newsletter_subscribers',
        index: 'newsletter_subscribers_unsubscribe_token_key',
        columns: ['unsubscribe_token'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'newsletters',
        index: 'newsletters_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'newsletters',
        index: 'newsletters_organization_id_idx',
        columns: ['organization_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'organization_invitations',
        index: 'organization_invitations_email_idx',
        columns: ['email'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'organization_invitations',
        index: 'organization_invitations_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'organization_invitations',
        index: 'organization_invitations_organization_id_idx',
        columns: ['organization_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'organization_members',
        index: 'organization_members_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'organization_members',
        index: 'organization_members_invitation_id_idx',
        columns: ['invitation_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'organization_members',
        index: 'organization_members_organization_id_user_id_key',
        columns: ['organization_id', 'user_id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'organization_members',
        index: 'organization_members_user_id_idx',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'organizations',
        index: 'organizations_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'organizations',
        index: 'organizations_reviewed_by_user_id_idx',
        columns: ['reviewed_by_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'organizations',
        index: 'organizations_verification_status_idx',
        columns: ['verification_status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'passkey_challenges',
        index: 'passkey_challenges_challenge_key',
        columns: ['challenge'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'passkey_challenges',
        index: 'passkey_challenges_expires_at_idx',
        columns: ['expires_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'passkey_challenges',
        index: 'passkey_challenges_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'passkey_challenges',
        index: 'passkey_challenges_user_id_idx',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payment_refunds',
        index: 'payment_refunds_created_by_user_id_idx',
        columns: ['created_by_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payment_refunds',
        index: 'payment_refunds_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'payment_refunds',
        index: 'payment_refunds_payment_id_idx',
        columns: ['payment_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payment_requests',
        index: 'payment_requests_created_by_user_id_idx',
        columns: ['created_by_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payment_requests',
        index: 'payment_requests_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'payment_requests',
        index: 'payment_requests_registration_id_requested_at_idx',
        columns: ['registration_id', 'requested_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payments',
        index: 'payments_created_by_user_id_idx',
        columns: ['created_by_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payments',
        index: 'payments_event_id_idx',
        columns: ['event_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payments',
        index: 'payments_fund_id_idx',
        columns: ['fund_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payments',
        index: 'payments_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'payments',
        index: 'payments_registration_id_idx',
        columns: ['registration_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payments',
        index: 'payments_registration_ref_idx',
        columns: ['registration_ref'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payouts',
        index: 'payouts_created_by_user_id_idx',
        columns: ['created_by_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payouts',
        index: 'payouts_event_id_number_key',
        columns: ['event_id', 'number'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'payouts',
        index: 'payouts_fund_id_idx',
        columns: ['fund_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payouts',
        index: 'payouts_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'payouts',
        index: 'payouts_recipient_user_id_idx',
        columns: ['recipient_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'privacy_notice_versions',
        index: 'privacy_notice_versions_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'privacy_notice_versions',
        index: 'privacy_notice_versions_scope_scope_id_idx',
        columns: ['scope', 'scope_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'privacy_notice_versions',
        index: 'privacy_notice_versions_scope_scope_id_version_key',
        columns: ['scope', 'scope_id', 'version'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'program_items',
        index: 'program_items_event_id_idx',
        columns: ['event_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'program_items',
        index: 'program_items_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'program_published_days',
        index: 'program_published_days_event_id_date_key',
        columns: ['event_id', 'date'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'program_published_days',
        index: 'program_published_days_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'registrations',
        index: 'registrations_event_id_group_idx',
        columns: ['event_id', 'group'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'registrations',
        index: 'registrations_event_privacy_notice_version_id_idx',
        columns: ['event_privacy_notice_version_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'registrations',
        index: 'registrations_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'registrations',
        index: 'registrations_organization_privacy_notice_version_id_idx',
        columns: ['organization_privacy_notice_version_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'registrations',
        index: 'registrations_payment_reference_key',
        columns: ['payment_reference'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'registrations',
        index: 'registrations_platform_privacy_policy_version_id_idx',
        columns: ['platform_privacy_policy_version_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'roommate_preferences',
        index: 'roommate_preferences_event_id_idx',
        columns: ['event_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'roommate_preferences',
        index: 'roommate_preferences_from_registration_id_to_registration_i_key',
        columns: ['from_registration_id', 'to_registration_id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'roommate_preferences',
        index: 'roommate_preferences_to_registration_id_idx',
        columns: ['to_registration_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'rooms',
        index: 'rooms_event_id_idx',
        columns: ['event_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'rooms',
        index: 'rooms_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'sessions',
        index: 'sessions_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'sessions',
        index: 'sessions_token_hash_key',
        columns: ['token_hash'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'sessions',
        index: 'sessions_user_id_idx',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'table_templates',
        index: 'table_templates_event_id_idx',
        columns: ['event_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'table_templates',
        index: 'table_templates_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'tasks',
        index: 'tasks_assignee_id_idx',
        columns: ['assignee_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tasks',
        index: 'tasks_due_date_idx',
        columns: ['due_date'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tasks',
        index: 'tasks_event_id_idx',
        columns: ['event_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tasks',
        index: 'tasks_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'tokens',
        index: 'tokens_token_hash_key',
        columns: ['token_hash'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'tokens',
        index: 'tokens_user_id_idx',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'two_factor_recovery_codes',
        index: 'two_factor_recovery_codes_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'two_factor_recovery_codes',
        index: 'two_factor_recovery_codes_user_id_idx',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_passkeys',
        index: 'user_passkeys_credential_id_key',
        columns: ['credential_id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_passkeys',
        index: 'user_passkeys_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_passkeys',
        index: 'user_passkeys_user_id_idx',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'users',
        index: 'users_email_key',
        columns: ['email'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'users',
        index: 'users_id_key',
        columns: ['id'],
        extras: { unique: true },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'admin_access_grants',
        foreignKey: {
          name: 'admin_access_grants_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'audit_logs',
        foreignKey: {
          name: 'audit_logs_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'beds',
        foreignKey: {
          name: 'beds_registration_id_fkey',
          columns: ['registration_id'],
          references: { schema: 'public', table: 'registrations', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'beds',
        foreignKey: {
          name: 'beds_room_id_fkey',
          columns: ['room_id'],
          references: { schema: 'public', table: 'rooms', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'chore_assignment_members',
        foreignKey: {
          name: 'chore_assignment_members_chore_assignment_id_fkey',
          columns: ['chore_assignment_id'],
          references: { schema: 'public', table: 'chore_assignments', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'chore_assignment_members',
        foreignKey: {
          name: 'chore_assignment_members_registration_id_fkey',
          columns: ['registration_id'],
          references: { schema: 'public', table: 'registrations', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'chore_assignments',
        foreignKey: {
          name: 'chore_assignments_chore_id_fkey',
          columns: ['chore_id'],
          references: { schema: 'public', table: 'chores', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'chore_assignments',
        foreignKey: {
          name: 'chore_assignments_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'chore_assignments',
        foreignKey: {
          name: 'chore_assignments_slot_id_fkey',
          columns: ['slot_id'],
          references: { schema: 'public', table: 'chore_slots', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'chore_slots',
        foreignKey: {
          name: 'chore_slots_chore_id_fkey',
          columns: ['chore_id'],
          references: { schema: 'public', table: 'chores', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'chores',
        foreignKey: {
          name: 'chores_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'event_finances',
        foreignKey: {
          name: 'event_finances_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'event_managers',
        foreignKey: {
          name: 'event_managers_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'event_managers',
        foreignKey: {
          name: 'event_managers_invitation_id_fkey',
          columns: ['invitation_id'],
          references: { schema: 'public', table: 'event_manager_invitations', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'event_managers',
        foreignKey: {
          name: 'event_managers_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'event_notes',
        foreignKey: {
          name: 'event_notes_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'event_notes',
        foreignKey: {
          name: 'event_notes_updated_by_user_id_fkey',
          columns: ['updated_by_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'event_retention_states',
        foreignKey: {
          name: 'event_retention_states_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'event_retention_states',
        foreignKey: {
          name: 'event_retention_states_postponed_by_id_fkey',
          columns: ['postponed_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'event_settings',
        foreignKey: {
          name: 'event_settings_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'events',
        foreignKey: {
          name: 'events_organization_id_fkey',
          columns: ['organization_id'],
          references: { schema: 'public', table: 'organizations', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'expenses',
        foreignKey: {
          name: 'expenses_category_id_fkey',
          columns: ['category_id'],
          references: { schema: 'public', table: 'finance_categories', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'expenses',
        foreignKey: {
          name: 'expenses_created_by_user_id_fkey',
          columns: ['created_by_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'expenses',
        foreignKey: {
          name: 'expenses_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'expenses',
        foreignKey: {
          name: 'expenses_fund_id_fkey',
          columns: ['fund_id'],
          references: { schema: 'public', table: 'finance_funds', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'expenses',
        foreignKey: {
          name: 'expenses_paid_by_user_id_fkey',
          columns: ['paid_by_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'feature_pauses',
        foreignKey: {
          name: 'feature_pauses_paused_by_user_id_fkey',
          columns: ['paused_by_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'files',
        foreignKey: {
          name: 'files_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'files',
        foreignKey: {
          name: 'files_expense_id_fkey',
          columns: ['expense_id'],
          references: { schema: 'public', table: 'expenses', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'files',
        foreignKey: {
          name: 'files_fund_transfer_id_fkey',
          columns: ['fund_transfer_id'],
          references: { schema: 'public', table: 'fund_transfers', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'files',
        foreignKey: {
          name: 'files_income_id_fkey',
          columns: ['income_id'],
          references: { schema: 'public', table: 'incomes', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'files',
        foreignKey: {
          name: 'files_message_delivery_id_fkey',
          columns: ['message_delivery_id'],
          references: { schema: 'public', table: 'message_deliveries', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'files',
        foreignKey: {
          name: 'files_message_id_fkey',
          columns: ['message_id'],
          references: { schema: 'public', table: 'messages', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'files',
        foreignKey: {
          name: 'files_message_template_id_fkey',
          columns: ['message_template_id'],
          references: { schema: 'public', table: 'message_templates', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'files',
        foreignKey: {
          name: 'files_newsletter_message_id_fkey',
          columns: ['newsletter_message_id'],
          references: { schema: 'public', table: 'newsletter_messages', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'files',
        foreignKey: {
          name: 'files_payout_id_fkey',
          columns: ['payout_id'],
          references: { schema: 'public', table: 'payouts', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'files',
        foreignKey: {
          name: 'files_registration_id_fkey',
          columns: ['registration_id'],
          references: { schema: 'public', table: 'registrations', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'finance_categories',
        foreignKey: {
          name: 'finance_categories_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'finance_categories',
        foreignKey: {
          name: 'finance_categories_parent_id_fkey',
          columns: ['parent_id'],
          references: { schema: 'public', table: 'finance_categories', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'finance_fee_funds',
        foreignKey: {
          name: 'finance_fee_funds_fund_id_fkey',
          columns: ['fund_id'],
          references: { schema: 'public', table: 'finance_funds', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'finance_fee_funds',
        foreignKey: {
          name: 'finance_fee_funds_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'finance_funds',
        foreignKey: {
          name: 'finance_funds_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'fund_transfers',
        foreignKey: {
          name: 'fund_transfers_created_by_user_id_fkey',
          columns: ['created_by_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'fund_transfers',
        foreignKey: {
          name: 'fund_transfers_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'fund_transfers',
        foreignKey: {
          name: 'fund_transfers_from_fund_id_fkey',
          columns: ['from_fund_id'],
          references: { schema: 'public', table: 'finance_funds', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'fund_transfers',
        foreignKey: {
          name: 'fund_transfers_to_fund_id_fkey',
          columns: ['to_fund_id'],
          references: { schema: 'public', table: 'finance_funds', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'fund_transfers',
        foreignKey: {
          name: 'fund_transfers_event_id_finance_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'event_finances', columns: ['event_id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'incomes',
        foreignKey: {
          name: 'incomes_category_id_fkey',
          columns: ['category_id'],
          references: { schema: 'public', table: 'finance_categories', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'incomes',
        foreignKey: {
          name: 'incomes_created_by_user_id_fkey',
          columns: ['created_by_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'incomes',
        foreignKey: {
          name: 'incomes_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'incomes',
        foreignKey: {
          name: 'incomes_fund_id_fkey',
          columns: ['fund_id'],
          references: { schema: 'public', table: 'finance_funds', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'incomes',
        foreignKey: {
          name: 'incomes_event_id_finance_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'event_finances', columns: ['event_id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'internal_fields',
        foreignKey: {
          name: 'internal_fields_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'legal_agreement_acceptances',
        foreignKey: {
          name: 'legal_agreement_acceptances_organization_id_fkey',
          columns: ['organization_id'],
          references: { schema: 'public', table: 'organizations', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'legal_agreement_acceptances',
        foreignKey: {
          name: 'legal_agreement_acceptances_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'legal_agreement_acceptances',
        foreignKey: {
          name: 'legal_agreement_acceptances_version_id_fkey',
          columns: ['version_id'],
          references: { schema: 'public', table: 'legal_document_versions', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'message_deliveries',
        foreignKey: {
          name: 'message_deliveries_message_id_fkey',
          columns: ['message_id'],
          references: { schema: 'public', table: 'messages', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'message_deliveries',
        foreignKey: {
          name: 'message_deliveries_message_template_id_fkey',
          columns: ['message_template_id'],
          references: { schema: 'public', table: 'message_templates', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'message_deliveries',
        foreignKey: {
          name: 'message_deliveries_registration_id_fkey',
          columns: ['registration_id'],
          references: { schema: 'public', table: 'registrations', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'message_templates',
        foreignKey: {
          name: 'message_templates_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'messages',
        foreignKey: {
          name: 'messages_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'messages',
        foreignKey: {
          name: 'messages_sent_by_user_id_fkey',
          columns: ['sent_by_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'newsletter_managers',
        foreignKey: {
          name: 'newsletter_managers_newsletter_id_fkey',
          columns: ['newsletter_id'],
          references: { schema: 'public', table: 'newsletters', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'newsletter_managers',
        foreignKey: {
          name: 'newsletter_managers_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'newsletter_messages',
        foreignKey: {
          name: 'newsletter_messages_newsletter_id_fkey',
          columns: ['newsletter_id'],
          references: { schema: 'public', table: 'newsletters', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'newsletter_messages',
        foreignKey: {
          name: 'newsletter_messages_sent_by_user_id_fkey',
          columns: ['sent_by_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'newsletter_subscribers',
        foreignKey: {
          name: 'newsletter_subscribers_newsletter_id_fkey',
          columns: ['newsletter_id'],
          references: { schema: 'public', table: 'newsletters', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'newsletters',
        foreignKey: {
          name: 'newsletters_organization_id_fkey',
          columns: ['organization_id'],
          references: { schema: 'public', table: 'organizations', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'organization_invitations',
        foreignKey: {
          name: 'organization_invitations_organization_id_fkey',
          columns: ['organization_id'],
          references: { schema: 'public', table: 'organizations', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'organization_members',
        foreignKey: {
          name: 'organization_members_invitation_id_fkey',
          columns: ['invitation_id'],
          references: { schema: 'public', table: 'organization_invitations', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'organization_members',
        foreignKey: {
          name: 'organization_members_organization_id_fkey',
          columns: ['organization_id'],
          references: { schema: 'public', table: 'organizations', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'organization_members',
        foreignKey: {
          name: 'organization_members_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'organizations',
        foreignKey: {
          name: 'organizations_reviewed_by_user_id_fkey',
          columns: ['reviewed_by_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'passkey_challenges',
        foreignKey: {
          name: 'passkey_challenges_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payment_collections',
        foreignKey: {
          name: 'payment_collections_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payment_refunds',
        foreignKey: {
          name: 'payment_refunds_created_by_user_id_fkey',
          columns: ['created_by_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payment_refunds',
        foreignKey: {
          name: 'payment_refunds_payment_id_fkey',
          columns: ['payment_id'],
          references: { schema: 'public', table: 'payments', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payment_requests',
        foreignKey: {
          name: 'payment_requests_created_by_user_id_fkey',
          columns: ['created_by_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payment_requests',
        foreignKey: {
          name: 'payment_requests_registration_id_fkey',
          columns: ['registration_id'],
          references: { schema: 'public', table: 'registrations', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payments',
        foreignKey: {
          name: 'payments_created_by_user_id_fkey',
          columns: ['created_by_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payments',
        foreignKey: {
          name: 'payments_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payments',
        foreignKey: {
          name: 'payments_fund_id_fkey',
          columns: ['fund_id'],
          references: { schema: 'public', table: 'finance_funds', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payments',
        foreignKey: {
          name: 'payments_registration_id_fkey',
          columns: ['registration_id'],
          references: { schema: 'public', table: 'registrations', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payments',
        foreignKey: {
          name: 'payments_event_id_finance_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'event_finances', columns: ['event_id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payouts',
        foreignKey: {
          name: 'payouts_created_by_user_id_fkey',
          columns: ['created_by_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payouts',
        foreignKey: {
          name: 'payouts_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payouts',
        foreignKey: {
          name: 'payouts_fund_id_fkey',
          columns: ['fund_id'],
          references: { schema: 'public', table: 'finance_funds', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payouts',
        foreignKey: {
          name: 'payouts_recipient_user_id_fkey',
          columns: ['recipient_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payouts',
        foreignKey: {
          name: 'payouts_event_id_finance_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'event_finances', columns: ['event_id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'program_items',
        foreignKey: {
          name: 'program_items_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'program_published_days',
        foreignKey: {
          name: 'program_published_days_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'registrations',
        foreignKey: {
          name: 'registrations_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'registrations',
        foreignKey: {
          name: 'registrations_event_privacy_notice_version_id_fkey',
          columns: ['event_privacy_notice_version_id'],
          references: { schema: 'public', table: 'privacy_notice_versions', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'registrations',
        foreignKey: {
          name: 'registrations_organization_privacy_notice_version_id_fkey',
          columns: ['organization_privacy_notice_version_id'],
          references: { schema: 'public', table: 'privacy_notice_versions', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'registrations',
        foreignKey: {
          name: 'registrations_platform_privacy_policy_version_id_fkey',
          columns: ['platform_privacy_policy_version_id'],
          references: { schema: 'public', table: 'legal_document_versions', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'roommate_preferences',
        foreignKey: {
          name: 'roommate_preferences_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'roommate_preferences',
        foreignKey: {
          name: 'roommate_preferences_from_registration_id_fkey',
          columns: ['from_registration_id'],
          references: { schema: 'public', table: 'registrations', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'roommate_preferences',
        foreignKey: {
          name: 'roommate_preferences_to_registration_id_fkey',
          columns: ['to_registration_id'],
          references: { schema: 'public', table: 'registrations', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'rooms',
        foreignKey: {
          name: 'rooms_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'sessions',
        foreignKey: {
          name: 'sessions_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'table_templates',
        foreignKey: {
          name: 'table_templates_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'tasks',
        foreignKey: {
          name: 'tasks_assignee_id_fkey',
          columns: ['assignee_id'],
          references: { schema: 'public', table: 'event_managers', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'tasks',
        foreignKey: {
          name: 'tasks_event_id_fkey',
          columns: ['event_id'],
          references: { schema: 'public', table: 'events', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'tokens',
        foreignKey: {
          name: 'tokens_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'two_factor_recovery_codes',
        foreignKey: {
          name: 'two_factor_recovery_codes_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'user_passkeys',
        foreignKey: {
          name: 'user_passkeys_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'user_two_factor',
        foreignKey: {
          name: 'user_two_factor_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      ...['users', 'organizations', 'newsletters'].map(sortNamesAlphabetically),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
