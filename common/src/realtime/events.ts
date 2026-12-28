import type { EventScopedPermission } from '../permissions/permissions.js';

/**
 * Resources that can be broadcast over a realtime stream. Each maps to the
 * "view" permission, or any of several, via {@link RESOURCE_VIEW_PERMISSION}.
 *
 * Note: beds are not a resource of their own — bed mutations emit a
 * `{ resource: 'room', id: roomId, operation: 'updated' }` event, since beds
 * are embedded in rooms (`Room.beds`) and covered by `event.rooms.view`.
 */
export type RealtimeResource =
  | 'event'
  | 'registration'
  | 'program_item'
  | 'program_published_day'
  | 'room'
  | 'roommate_preference'
  | 'task'
  | 'note'
  | 'chore'
  | 'choreAssignment'
  | 'manager'
  | 'message'
  | 'file'
  | 'table_template'
  | 'internal_field'
  | 'setting'
  | 'expense'
  | 'finance_category'
  | 'payout'
  | 'income'
  | 'finance_fund'
  | 'finance_settings'
  | 'fund_transfer'
  | 'registration_fee';

/**
 * `created` / `updated` / `deleted` target a single entity (`id` set).
 * `invalidated` targets the whole collection (`id` is null) — emitted for bulk
 * operations where per-entity events would trigger a refetch stampede.
 */
export type RealtimeOperation =
  'created' | 'updated' | 'deleted' | 'invalidated';

/**
 * Invalidation-only realtime event. Carries no model data — recipients refetch
 * the affected resource through the REST API, where full (field-level)
 * authorization is enforced. See architecture/live-updates-plan.md.
 */
export interface RealtimeEvent {
  resource: RealtimeResource;
  /** Entity id; `null` only when `operation === 'invalidated'` (collection-level). */
  id: string | null;
  operation: RealtimeOperation;
  /**
   * The "view" permission a recipient must hold to be told about this change.
   * Enforced per event by the SSE stream handler, so a single event stream can
   * carry resources that not every event role may see (e.g. managers, messages).
   * Of a list, any one is enough.
   */
  requiredPermission?: EventScopedPermission | readonly EventScopedPermission[];
  /**
   * Id of the client (browser tab / app instance) that triggered the change,
   * taken from the {@link CLIENT_ID_HEADER} request header. Clients ignore
   * events whose origin is their own — the originator already has the
   * authoritative state from the mutation response, so it must not refetch.
   */
  origin?: string;
  /** ISO-8601 timestamp of when the change was emitted. */
  at: string;
}

/**
 * Request header carrying the originating client's id on mutating requests, so
 * the server can stamp {@link RealtimeEvent.origin} and the originator can skip
 * its own echo.
 */
export const CLIENT_ID_HEADER = 'X-Client-Id';

/**
 * The view permission required to receive events for a given resource. The SSE
 * layer is event-scoped end to end, so these are always event permissions.
 *
 * `program_published_day` deliberately shares `program_item`'s permission —
 * a published day is meaningless without the items it publishes, so anyone
 * who can see program items can see which days are published.
 */
export const RESOURCE_VIEW_PERMISSION: Record<
  RealtimeResource,
  EventScopedPermission | readonly EventScopedPermission[]
> = {
  event: 'event.view',
  registration: 'event.registrations.view',
  program_item: 'event.program_items.view',
  program_published_day: 'event.program_items.view',
  room: 'event.rooms.view',
  roommate_preference: 'event.rooms.view',
  task: 'event.tasks.view',
  note: 'event.notes.view',
  chore: 'event.chores.view',
  choreAssignment: 'event.chore_assignments.view',
  manager: 'event.managers.view',
  message: 'event.messages.view',
  file: 'event.files.view',
  table_template: 'event.table_templates.view',
  setting: 'event.view',
  // The definitions only; the values are the registrations'.
  internal_field: 'event.view',
  // Counselors see only their own expenses and payouts: no events about others'.
  expense: 'event.expenses.view',
  payout: 'event.payouts.view',
  income: 'event.expenses.view',
  fund_transfer: 'event.expenses.view',
  // Everyone who records needs the category and fund pickers current.
  finance_category: 'event.expenses.create',
  // Fees land in a fund too: those who see payments read funds as well.
  finance_fund: ['event.expenses.create', 'event.payments.view'],
  // Whoever works with finances follows the lock.
  finance_settings: ['event.expenses.create', 'event.expenses.view'],
  // By registration id: its balance, payments and refunds.
  registration_fee: 'event.payments.view',
};
