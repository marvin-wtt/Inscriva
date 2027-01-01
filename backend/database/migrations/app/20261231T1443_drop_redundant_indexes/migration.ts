#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/3cff66f05905bea45777cac88968e8447621c2d29d35c78447ead02db26ca969/contract';
import startContract from '../../snapshots/3cff66f05905bea45777cac88968e8447621c2d29d35c78447ead02db26ca969/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/87a172292b5f5107746aaaabd4ae2bc3bcc2fc43480cc935eaf6f80256474644/contract';
import endContract from '../../snapshots/87a172292b5f5107746aaaabd4ae2bc3bcc2fc43480cc935eaf6f80256474644/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropIndex({
        schema: 'public',
        table: 'admin_access_grants',
        index: 'admin_access_grants_id_key',
      }),
      this.dropIndex({ schema: 'public', table: 'audit_logs', index: 'audit_logs_id_key' }),
      this.dropIndex({ schema: 'public', table: 'beds', index: 'beds_id_key' }),
      this.dropIndex({
        schema: 'public',
        table: 'chore_assignment_members',
        index: 'chore_assignment_members_id_key',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'chore_assignments',
        index: 'chore_assignments_id_key',
      }),
      this.dropIndex({ schema: 'public', table: 'chore_slots', index: 'chore_slots_id_key' }),
      this.dropIndex({ schema: 'public', table: 'chores', index: 'chores_id_key' }),
      this.dropIndex({
        schema: 'public',
        table: 'event_manager_invitations',
        index: 'event_manager_invitations_id_key',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'event_managers',
        index: 'event_managers_event_id_idx',
      }),
      this.dropIndex({ schema: 'public', table: 'event_managers', index: 'event_managers_id_key' }),
      this.dropIndex({ schema: 'public', table: 'event_settings', index: 'event_settings_id_key' }),
      this.dropIndex({ schema: 'public', table: 'events', index: 'events_id_key' }),
      this.dropIndex({ schema: 'public', table: 'expenses', index: 'expenses_id_key' }),
      this.dropIndex({ schema: 'public', table: 'files', index: 'files_id_key' }),
      this.dropIndex({
        schema: 'public',
        table: 'finance_categories',
        index: 'finance_categories_id_key',
      }),
      this.dropIndex({ schema: 'public', table: 'finance_funds', index: 'finance_funds_id_key' }),
      this.dropIndex({ schema: 'public', table: 'fund_transfers', index: 'fund_transfers_id_key' }),
      this.dropIndex({ schema: 'public', table: 'incomes', index: 'incomes_id_key' }),
      this.dropIndex({
        schema: 'public',
        table: 'internal_fields',
        index: 'internal_fields_id_key',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'job_rate_limits',
        index: 'job_rate_limits_queue_key',
      }),
      this.dropIndex({ schema: 'public', table: 'jobs', index: 'jobs_id_key' }),
      this.dropIndex({
        schema: 'public',
        table: 'legal_agreement_acceptances',
        index: 'legal_agreement_acceptances_id_key',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'legal_document_versions',
        index: 'legal_document_versions_id_key',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'message_deliveries',
        index: 'message_deliveries_id_key',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'message_templates',
        index: 'message_templates_id_key',
      }),
      this.dropIndex({ schema: 'public', table: 'messages', index: 'messages_id_key' }),
      this.dropIndex({
        schema: 'public',
        table: 'newsletter_managers',
        index: 'newsletter_managers_id_key',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'newsletter_managers',
        index: 'newsletter_managers_newsletter_id_idx',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'newsletter_messages',
        index: 'newsletter_messages_id_key',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'newsletter_subscribers',
        index: 'newsletter_subscribers_id_key',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'newsletter_subscribers',
        index: 'newsletter_subscribers_newsletter_id_idx',
      }),
      this.dropIndex({ schema: 'public', table: 'newsletters', index: 'newsletters_id_key' }),
      this.dropIndex({
        schema: 'public',
        table: 'organization_invitations',
        index: 'organization_invitations_id_key',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'organization_members',
        index: 'organization_members_id_key',
      }),
      this.dropIndex({ schema: 'public', table: 'organizations', index: 'organizations_id_key' }),
      this.dropIndex({
        schema: 'public',
        table: 'passkey_challenges',
        index: 'passkey_challenges_id_key',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'payment_refunds',
        index: 'payment_refunds_id_key',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'payment_requests',
        index: 'payment_requests_id_key',
      }),
      this.dropIndex({ schema: 'public', table: 'payments', index: 'payments_id_key' }),
      this.dropIndex({ schema: 'public', table: 'payouts', index: 'payouts_id_key' }),
      this.dropIndex({
        schema: 'public',
        table: 'privacy_notice_versions',
        index: 'privacy_notice_versions_id_key',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'privacy_notice_versions',
        index: 'privacy_notice_versions_scope_scope_id_idx',
      }),
      this.dropIndex({ schema: 'public', table: 'program_items', index: 'program_items_id_key' }),
      this.dropIndex({
        schema: 'public',
        table: 'program_published_days',
        index: 'program_published_days_id_key',
      }),
      this.dropIndex({ schema: 'public', table: 'registrations', index: 'registrations_id_key' }),
      this.dropIndex({ schema: 'public', table: 'rooms', index: 'rooms_id_key' }),
      this.dropIndex({ schema: 'public', table: 'sessions', index: 'sessions_id_key' }),
      this.dropIndex({
        schema: 'public',
        table: 'table_templates',
        index: 'table_templates_id_key',
      }),
      this.dropIndex({ schema: 'public', table: 'tasks', index: 'tasks_id_key' }),
      this.dropIndex({
        schema: 'public',
        table: 'two_factor_recovery_codes',
        index: 'two_factor_recovery_codes_id_key',
      }),
      this.dropIndex({ schema: 'public', table: 'user_passkeys', index: 'user_passkeys_id_key' }),
      this.dropIndex({ schema: 'public', table: 'users', index: 'users_id_key' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
