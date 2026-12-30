# CLAUDE.md — backend/

Backend-specific conventions. The repo-wide overview, commands, and pitfalls live in the root `CLAUDE.md`.

## Module System

Each feature is an `AppModule` (`src/core/base/AppModule.ts`); all lifecycle hooks are optional and called during boot.

Cross-cutting mechanisms (`src/core/`: database, i18n, queue, scheduler, mail,
realtime) implement `CoreModule` instead — the same lifecycle minus the
routing/permission hooks. `modules.ts` lists them separately: core modules boot
before every `AppModule` and shut down after them, so a feature can rely on
them throughout its own teardown.

**Core never imports from app** (ESLint enforces it for `src/core`, `src/utils`
and `src/config`). Where core needs something a feature owns, the feature
registers it: a scope resolver (`registerScopeResolvers()`), the passport
strategies (`SessionModule.configure()`). What belongs where:

- **core**: a mechanism several features use, knowing none of their rules. It may
  own the table it runs on (`Job`, `ScheduledJobRun`, `AdminAccessGrant`)
- **app**: anything with domain rules or its own endpoints, even over a core
  mechanism (`#app/queue`, `#app/captcha`), however many modules import it
  (`#app/audit`, `#app/featurePause`)

## Dependency Injection (InversifyJS)

- Services must be decorated with `@injectable()`
- Inject via constructor, by class: `@inject(UserService)`; the app config with `@Config()`
- All bindings are singletons
- Symbols, for what has no class, live in `src/core/ioc/types.ts`

## Request Flow

```
Request → Router → Controller → Service (business logic) → Prisma → Response
```

- Middleware lives with the core mechanism it serves — there is no `src/middlewares/`: request pipeline (model binding,
  validation, request extensions, errors, maintenance) in `#core/router/`, `auth`/`guest`/session/CSRF in
  `#core/auth/`, `guard()` beside the `GuardFn` combinators in `#core/guard`, limiters in
  `#core/rate-limit/limiters`, `multipart` in `#core/storage/`. A feature's own middleware stays in its module.
  `ApiError`, `controller()` (`bindController`) and `catchMiddlewareAsync` sit in `#core/router/` beside the error
  middleware. `#utils/` is only for generic helpers with no owning mechanism — a helper tied to one core or app
  module (cookies, Prisma JSON nulls, email preview text) lives in that module
- Use `Zod` for complex data shapes (JSON columns, form definitions)
- Extend `ModuleRouter` for all routers; use model binding for route params (`:eventId` → `Event` entity)
- In controllers, prefer the bound model's `.id` (e.g. `req.modelOrFail('event').id`) over the raw route param (`req.params.eventId`) for service calls and realtime emits — the binding already fetched and validated the entity, so there's no cost to using it, and it's the only option for guard-derived bindings that have no route param at all
- Throw `ApiError` from services; centralized error middleware handles the response
- Use RBAC permission guards — never write ad-hoc role comparisons

## Database

- **Prisma 8** with PostgreSQL. Services query through `models()` and open transactions with `ormTransaction()`, both
  from `#core/database/orm.client`; whatever a transaction calls joins it. Await its queries one by one
- `updateFirst` and `deleteFirst` return `null` for a missing row: wrap them in `found()` for a 404
- Migrations, seeders, factories and tests are still on Prisma 7 (`architecture/postgres-prisma8-plan.md`), so the
  schema stands twice until that is done: `prisma/schema.prisma` and `prisma/contract.prisma`
- Primary keys are **ULID strings** (26 chars), never integers
- Multilingual fields stored as **`jsonb` columns**, always a locale record (`Translatable`): either
  `{ default }` alone (untranslated) or locale keys alone, never both and never empty — validate them with
  `translatable()` / `nullableTranslatable()` from `#core/validation/helper`. Per-group values (`organizer`,
  `price`, …) are `PerGroup`, which may be bare
- jsonb doesn't keep key order, so compare JSON
  structurally (`isDeepStrictEqual`), never as strings
- Text comparisons are **case-sensitive**: filters use `ilike(containing(text))`, and emails are stored lowercased
  (`EmailSchema` in `#core/validation/helper`)
- Concurrent writes: lock only where a collision would leave something wrong that nobody notices (places, money, kept
  proof). Prefer a unique constraint or one conditional write (`updateAndCount` with the expected state in `where`); a row
  lock (`FOR UPDATE`/`FOR SHARE`) to read, decide, then write; an advisory lock only when there is no row to lock.
  Not `Serializable`: in Postgres the conflicting transaction fails instead of waiting
- Postgres has no gap locks: a statement that waited for another transaction doesn't see the rows that one inserted.
  Take the lock in a statement of its own first
- Lock in the same order everywhere, or two transactions deadlock: `event_finances` before `events`. Taking a number
  (`finance.sequence.ts`) locks the former, and inserting or deleting anything of an event can lock the latter
- Postgres creates no index for a foreign key: add `@@index` for each relation field no other index starts with
- Rows come back in no fixed order, and an edit moves them: give every list an `orderBy`
- Schema changes and migrations: root pitfall 3 and the `prisma-migration` skill

## Authentication

- Opaque sessions (`#app/session`): the web client holds the token in an httpOnly cookie, other clients send it as
  a bearer token. TOTP 2FA and passkeys
- Emailed links (`TokenService`) carry random tokens stored only as their SHA-256; recovery codes
  (`#app/recoveryCode`) stand in for any second factor and exist while the user has one
- The sign-in step tokens (TOTP step, resend verification) are stored the same way; there are no JWTs. The TOTP
  step is consumed once its code is accepted — see `architecture/auth-security.md`, A
- Sensitive account changes need `recentAuth()` (`#core/auth/auth.middleware`): the session signed in or passed
  `POST /auth/confirm` within ten minutes, with the user's second factor if they have one
- Every route behind `auth()` needs a session with a second factor (`#core/auth/second-factor`); only the account
  routes a user needs to set one up pass `auth({ secondFactor: 'setup' })`, which still refuses a user who has one
  but signed in without it. Those reach only `auth({ secondFactor: 'confirm' })`: `GET /profile` and
  `/auth/confirm`. The scoped guards check it too, for routes without `auth()`
- System roles: `USER`, `ADMIN`
- Event-scoped roles: `DIRECTOR`, `COORDINATOR`, `TREASURER`, `COUNSELOR`, `VIEWER`
- Newsletter-scoped roles: `OWNER`, `EDITOR`, `VIEWER`
- Organization-scoped roles: `ADMIN`, `MEMBER` (a permission scope of its own, unrelated to the system role)

## Permission scopes

Permissions are scoped RBAC. All three scopes — `event`, `newsletter`,
`organization` — run through **one** generic mechanism, declared in
`common/src/permissions/scopes.ts`:

```ts
export interface PermissionScopes {
  event: { role: EventManagerRole; permission: EventScopedPermission };
  newsletter: { role: NewsletterManagerRole; permission: NewsletterPermission };
  organization: { role: OrganizationRole; permission: OrganizationPermission };
}
```

- **Declare**: a module returns its grants from `registerPermissions()`, keyed by scope. `boot.ts` merges them into the
  single `permissionRegistry`
  (`permissionRegistry.for('event').getPermissions(role)`). Registration is additive, so no one file holds the whole
  policy — `tests/unit/core/permission-registry.test.ts`
  snapshots the assembled result.
- **Guard**: `scoped(scope, permission)` (`#core/permission/permission.guard`) reads the bound model named by the scope's
  `ScopeResolver` and asks it for the user's permission set. `hasEventPermission(p)`, `newsletterManager(p)` and
  `organizationMember(p)` are one-line aliases of it. The owning module declares its resolver by returning it from
  `registerScopeResolvers()`; `boot.ts` registers each one and then calls `assertScopeResolversComplete()`, so a scope
  left unwired fails the boot instead of 500-ing on the first guarded request. Exactly one module owns a scope —
  registering a second resolver for it throws. Both the resolver and its alias live in the **subject** module's guard
  file, named after the scope's bound model (`event/event.guard.ts`, `newsletter/newsletter.guard.ts`,
  `organization/organization.guard.ts`) — not in the membership module whose service they call. Guards over a membership
  _record_ (`eventManagerSelf`, `eventManagerSubscriber`) stay with that record's module.
- **Resolve once per scope**: `EventManagerService.getManagerAuthorization`,
  `NewsletterManagerService.getManagerPermissions` and
  `OrganizationMemberService.getMemberPermissions` are the only places their scope's permissions are computed; the
  guard, the profile resource and (for events) the SSE subscriber all go through them. A bulk lookup over many
  records (`EventManagerService.usersWithManagerPermission`) resolves each record with the same helper
  (`recordPermissions`) instead of a role list of its own.
- **Type safety**: use `ScopePermission<'event'>` (or `EventScopedPermission`) for event-only APIs. `Permission` is the
  union of all three scopes — passing an organization string to a event API must be a compile error, not a silent
  `false`.
- **Adding a permission**: use the `add-permission` skill.
- **Never hardcode the matrix in the frontend.** `GET /permissions` serves
  `permissionRegistry.toMatrix()`; `usePermissionMatrix(scope)` consumes it.
- **Own records**: grant `'event.<resource>.edit:own'` to reach only records the user
  owns. Ownership is declared once per model, where its router binds it:
  `bindModel('<model>', handler, { ownedBy: ['createdByUserId'] })` — only fields
  holding a user id are accepted.
  - A record route opts in by naming the model:
    `hasEventPermission('event.<resource>.edit', { own: '<model>' })`. Without `own`,
    a `:own` grant never passes; a model that isn't bound or declares no owners throws.
  - A list takes `?view=all|own` (default `own`):
    `hasEventView(p)` lets `all` through only on the full grant, and the handler
    filters `own` with `ownedBy(model, userId)`.
  - Resources expose `owned: ownedByRequester(model, data)`; the frontend's
    `canOn(p, record)` reads it.

State rules (`registrationOpen`, `eventOrganizationVerified`,
`eventManagerSelf`, `organizationMemberSelf`, `buildEventWhere`, `file.guard.ts`)
are deliberately **not** permissions — they stay plain `GuardFn`s composed with
`or`/`and`.

## Email

- MJML templates in `backend/src/views/emails/`
- Use `Mailable` pattern; register in the mailable registry
- Dev email preview: http://localhost:1080 (MailDev)

## Background Jobs & Queues

Two distinct systems, both wired through the module lifecycle:

**Async work queues** (`src/core/queue/`) — for deferred/retried unit-of-work jobs
(e.g. sending mail, processing file uploads).

- `Queue` is the abstract base (job context, logging, metrics); `DatabaseQueue` runs
  on the Prisma `Job` model. Integration tests swap in a `TestQueue` that runs each
  job on `.add()` (`tests/integration/mocks/mockQueue.ts`).
- Inject `QueueManager` and call `queueManager.create<Payload, Result>('name', options)`
  in a service constructor, then `.process(handler)` to consume and `.add(name, payload, opts)`
  to enqueue. `QueueManager` keeps every queue as a singleton and closes them on shutdown.
- Jobs are delivered **at least once**: one runs again if its worker crashes before
  the outcome is saved, so write handlers to tolerate it. A crash counts as an attempt.
- `.add()` inside `ormTransaction()` joins the transaction:
  the job exists only once it commits.
- Admin queue inspection/retry lives in `src/app/queue/` (`/admin/queues` routes).

**Recurring scheduler** (`src/core/scheduler/JobScheduler.ts`) — for cron-style
recurring tasks (e.g. token cleanup, pruning old job records).

- Wraps `croner`. Modules register jobs in the `registerJobs(scheduler)` hook:
  `scheduler.schedule('job-name', '0 3 * * *', () => resolve(Service).method())`.
- Registration is idempotent (duplicate names ignored); the scheduler owns job
  lifecycle logging and is stopped deterministically on shutdown.
- Every instance schedules every job, but each tick runs on one: the first to
  insert its `scheduled_job_runs` row (`RunClaims` → `DatabaseRunClaims`). Patterns
  have minute resolution — a seconds field would break the tick key.

Both run their handlers inside a job context (`core/context/jobContext.ts`,
AsyncLocalStorage). The logger stamps it on every entry as `job`, including
entries from shared code the job calls. Don't repeat queue/job ids in log messages.

## Logging

Pino (`#core/logger`), JSON lines to stdout; pretty-printed in development.
Errors go in the first argument — `logger.error({ err }, 'msg')` — never after
the message, where pino treats them as format arguments and drops them. An Error
logged at `error` (as `err` or the sole argument) is reported to the error
trackers. Every entry inside a request carries `requestId` and `userId` from the
request context; don't repeat them in messages. One access line per request
comes from `#core/router/request-log.middleware`.

## Metrics

`#core/metrics`: opt-in (`METRICS_ENABLED`), served by `MetricsModule` on its
own port, outside Express. Record through the `metrics` singleton
(`#core/metrics/metrics.registry`) — never import `prom-client` outside
`prometheus.backend.ts`, so the backend can become OpenTelemetry by swapping
that one file. Declare instruments at module level beside the code that records
them, with OpenTelemetry-style names (`inscriva.mail.sent`) and the unit apart
(`unit: 's'`); the backend derives the Prometheus name. Labels are a small fixed
set — never ids. Current values (queue depth) are `observableGauge`s read at
scrape time, not set by hand. Disabled, every instrument is a no-op.

Request metrics come from `#core/metrics/http-metrics.middleware` (OpenTelemetry
HTTP names). The `http_route` label is built from declared paths only, never
the request: `mountRouter()` (which `useRouter()` calls) carries the declared
mount pattern on each request entering the router, labelling it `<mount>/*`
(so one router may be mounted at several paths), and every
`get`/`post`/`put`/`patch`/`delete`/`all` route of a `createRouter()` router
gets a first handler that refines it to the route's own pattern (given back if
the route passes the request on, as a declining link preview does). Mount API
routers through those, never a bare `router.use(path, child)`: the labels would
lose the prefix (a warning is logged once). Health checks are left out and
counted by `inscriva.health.checks`. A long-lived response (an SSE
stream) calls `excludeFromRequestMetrics(res)` before writing its headers.

## Organizations

Events and newsletters are owned by an `Organization`, moderated by system administrators — full design in
`architecture/organizations.md`. Roles are `ADMIN`/`MEMBER`, resolved through the
`organization` permission scope (see [Permission scopes](#permission-scopes)).

- `organizationId` is **required** on `POST /events` and `POST /newsletters`; there is no server-side default. The id
  arrives in the body and guards run before validation, so
  `organizationFromBody()` binds it as the `organization` model ahead of
  `guard(organizationMember(…))`.
- An unverified organization may build events and newsletters freely, publication settings included — reach is **gated at
  the outward-facing action**, never at write time. The gates are
  `buildEventWhere` (public listing), the event `show` route guard,
  `eventPubliclyVisible` (link previews — see below), `registrationOpen`
  combined with `eventOrganizationVerified` (registrations), and
  `newsletterOrganizationVerified` (sending newsletter messages, and adding or importing subscribers, since each is
  mailed a confirmation). Management UI reads
  `Event.organizationVerificationStatus` / `Newsletter.organizationVerificationStatus` to explain why a event isn't
  reaching anyone or why sending is disabled.
- Organization `ADMIN`s hold exactly `ORGANIZATION_EVENT_PERMISSIONS`
  (`event.view`, `event.edit`, `event.managers.view`) on every event their organization owns, merged in
  `EventManagerService.getManagerAuthorization()`, and exactly `ORGANIZATION_NEWSLETTER_PERMISSIONS`
  (`newsletter.view`, `newsletter.managers.view`) on every newsletter it owns, merged in
  `NewsletterManagerService.getManagerPermissions()`. **Never extend either constant to personal data** — registrations
  for events, subscribers for newsletters — nor to `newsletter.messages.*`; tests assert both sets' exact contents.
- Those implicit grants carry no manager record, so the owning entities never appear under
  `GET /profile/events` or `GET /profile/newsletters`. `GET /organizations/:id/events` and
  `GET /organizations/:id/newsletters` exist to make them reachable — add the matching listing whenever a new implicit
  grant is introduced, or the permission is unreachable outside a direct link.

## Realtime (SSE live updates)

Permission-filtered, invalidation-only SSE — full design in
`architecture/live-updates-plan.md`. One stream per event
(`GET /events/:eventId/stream`); events carry `{resource, id, operation}` plus a
`requiredPermission` that the stream handler enforces per subscriber; clients
refetch via REST (single auth path). Echo suppression: the `X-Client-Id` header
is stored in the ambient request context (`core/context/requestContext.ts`,
AsyncLocalStorage) and stamped onto `event.origin` by `RealtimeService` itself.

Emits live exclusively in controllers, fire-and-forget (`void`) — never inject `RealtimeService`
into services. To add realtime to a module, use the `add-realtime-resource` skill.

Driver: `REALTIME_DRIVER` env (`memory` by default, or `redis`). Multi-instance
deploys must set `REALTIME_DRIVER=redis`.

## Link previews (Open Graph)

`/`, `/events/:eventId` and the legacy `/camps/:eventId` are served with a server-rendered `<head>`. The mechanics live in
`src/core/seo/CLAUDE.md`. Two rules hold everywhere: a page resolver **must not depend on who is asking** (rendered
pages are publicly cacheable), and it publishes event data anonymously, so its visibility must come from
`eventPubliclyVisible` and agree with `GET /api/v1/events/:eventId` — never inline a condition in the meta route.

## Bot protection (captcha)

`#core/captcha`: the `captcha(action)` middleware, a no-op when `CAPTCHA_DRIVER` is unset. To protect an endpoint or add
a driver, use the `add-captcha` skill.

## Backend Path Alias

`#*` maps to `src/*` in backend TypeScript.
