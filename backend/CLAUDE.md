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

- **Prisma** with PostgreSQL. Services query through `models()` and open transactions with `ormTransaction()`, both
  from `#core/database/orm.client`; whatever a transaction calls joins it. Await its queries one by one
- `updateFirst` and `deleteFirst` return `null` for a missing row: wrap them in `found()` for a 404
- The schema is `database/contract.prisma`; row types come from `#core/database/models`. Tests and seeders query
  through `models()` too, and create rows with `database/factories`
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

Scoped RBAC over three scopes, `event`, `newsletter` and `organization`, through one mechanism. Its design is in
`src/core/permission/CLAUDE.md`; to add a permission, use the `add-permission` skill.

- Guard routes with `hasEventPermission(p)`, `newsletterManager(p)` or `organizationMember(p)`, never a role comparison
- Type event-only APIs with `EventScopedPermission`, not `Permission`, the union of all scopes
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
- Rules about a record's state (`registrationOpen`, `eventOrganizationVerified`, `file.guard.ts`) are plain `GuardFn`s
  composed with `or`/`and`, not permissions

## Email

- Templates are Vue components in `backend/src/views/emails/` that render MJML; `npm run dev` and `build` compile them
- Each mail is a `Mailable` class (`#core/mail/mail.base`), registered with the `MailableRegistry` in its module's `configure()`
- Dev email preview: http://localhost:1080 (MailDev)

## Background Jobs & Queues

Two systems, both wired through the module lifecycle; details in `src/core/queue/CLAUDE.md`.

- **Work queues** (`src/core/queue/`), for deferred or retried work such as mail:
  `queueManager.create<Payload, Result>('name', options)` in a service constructor, then `.process(handler)` and
  `.add(name, payload, opts)`. Jobs run **at least once**, so handlers must tolerate a repeat. `.add()` inside
  `ormTransaction()` joins the transaction
- **Scheduler** (`src/core/scheduler/`), for cron-style tasks: `scheduler.schedule('job-name', '0 3 * * *', handler)` in a
  module's `registerJobs(scheduler)`. Each tick runs on one instance; patterns have minute resolution. Off in
  `MAINTENANCE_MODE`
- The logger stamps every entry of a job with `job`; don't repeat queue or job ids in messages

## Logging

Pino (`#core/logger`), JSON lines to stdout; pretty-printed in development.
Errors go in the first argument — `logger.error({ err }, 'msg')` — never after
the message, where pino treats them as format arguments and drops them. An Error
logged at `error` (as `err` or the sole argument) is reported to the error
trackers. Every entry inside a request carries `requestId` and `userId` from the
request context; don't repeat them in messages. One access line per request
comes from `#core/router/request-log.middleware`.

## Metrics

`#core/metrics`, opt-in (`METRICS_ENABLED`); details in `src/core/metrics/CLAUDE.md`.

- Record through the `metrics` singleton (`#core/metrics/metrics.registry`), with instruments declared at module level
  beside the code they measure. Labels are a small fixed set, never ids
- Mount API routers with `useRouter()` / `mountRouter()`, never a bare `router.use(path, child)`: request metrics would
  lose the path
- A long-lived response (an SSE stream) calls `excludeFromRequestMetrics(res)` before writing its headers

## Organizations

Events and newsletters belong to an `Organization`, moderated by system administrators. The rules are in
`src/app/organization/CLAUDE.md`, the design in `architecture/organizations.md`. Two hold everywhere:

- An unverified organization's reach is gated at the outward-facing action, never at write time
- `ORGANIZATION_EVENT_PERMISSIONS` and `ORGANIZATION_NEWSLETTER_PERMISSIONS` never reach personal data: no registrations,
  no subscribers

## Realtime (SSE live updates)

Permission-filtered, invalidation-only SSE — full design in
`architecture/live-updates-plan.md`. One stream per event
(`GET /events/:eventId/stream`); events carry `{resource, id, operation}` plus a
`requiredPermission` that the stream handler enforces per subscriber; clients
refetch via REST (single auth path). Echo suppression: the `X-Client-Id` header
is stored in the ambient request context (`core/context/requestContext.ts`,
AsyncLocalStorage) and stamped onto `event.origin` by `RealtimeService` itself.

Emit from controllers, fire-and-forget (`void`), never from services. Work without a request emits at its own edge, like
`message-bounce-notifier.ts`. To add realtime to a module, use the `add-realtime-resource` skill.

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

`#*` maps to `src/*` in TypeScript. At runtime the `imports` in `package.json` apply: a new top-level folder in `src/`
needs an entry there.
