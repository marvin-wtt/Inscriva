# Paused Features — Design & Plan

**Status:** implemented (see [Phases](#phases)). Tracks #731.

**A system administrator can pause a self-service feature for the whole instance from the administration area, without
a deploy, and resume it later.** These are kill switches for spam waves, abuse, runaway costs, provider outages and
resource shortages (storage, mail volume, server capacity). They are not feature flags for rolling out unfinished work,
and they are not per-event or per-organization settings.

## Why this design

- **Pausing is the exception.** Every feature runs unless an administrator paused it, and an instance that never opens
  the page behaves exactly as today. A feature is pausable only where stopping it at short notice is a realistic
  response to an incident.
- **A row means paused.** The table holds only the exceptions. Pausing inserts a row with who, when and an optional
  note; resuming deletes it. There's no "enabled" column to drift, and "no row" needs no default.
- **Pause, not disable.** The word tells administrators and users alike that the feature is coming back. It also reads
  the right way round in code: `isPaused('signup')` is true exactly when signup is stopped.
- **Gate the outward action, not the data.** As with unverified organizations (CLAUDE.md pitfall 8), a pause refuses
  the request that starts something (signing up, submitting a registration, sending a newsletter). Saving drafts,
  editing and reading keep working, and nothing already stored is touched.
- **Self-service only.** A pause stops what strangers and ordinary users start. Event managers acting on their own event
  (adding a registration by hand) and administrators in the administration area are not blocked: the administrator can
  resume the feature if needed, and a manager's manual entry isn't the abuse vector.
- **Features are named in code, not in a DB enum.** Adding a pausable feature later is one entry in `common` plus one
  middleware on a route, with no migration.
- **Security controls are not pausable.** Captcha, rate limits and 2FA stay in env config. A button that quietly
  removes bot protection is a liability, not a feature.

## Scope

### Pausable features

| Feature             | Paused, it refuses                                                            | Keeps working                                                           |
| ------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `signup`            | `POST /auth/register`                                                         | login, password reset, email verification, admin `POST /users`          |
| `registrations`     | the public branch of `POST /events/:eventId/registrations`                    | managers with `event.registrations.create`, editing registrations       |
| `organizations`     | `POST /organizations`                                                         | editing, verification submissions and reviews                           |
| `events`            | `POST /events`, including copying a reference event                           | editing existing events, their registrations                            |
| `newsletterSignups` | the public newsletter signup (`newsletter-signup.routes.ts`)                  | confirm and unsubscribe links, manager-side add/import                  |
| `uploads`           | `POST /files`, event files, attachments on messages and templates (see below) | downloading and deleting existing files                                 |
| `messages`          | sending event messages (`POST /messages`, resend) and newsletter messages     | transactional mail (confirmations, password reset), already queued mail |
| `receiptScan`       | `POST /events/:eventId/expenses/scan` (Azure Document Intelligence)           | creating expenses and attaching receipts by hand                        |
| `translation`       | `POST /translations` (DeepL or Google)                                        | entering translations by hand                                           |

**Events and capacity.** Event creators are members of verified organizations, so pausing `events` isn't about spam.
It's the capacity lever: when storage, mail volume or server load runs short, it stops the instance from growing while
every running event and its registrations carry on. Pausing `registrations` would be the wrong lever there, since it
breaks events people already rely on.

**External services.** Both paid integrations already have an availability check that the frontend reads:
`TranslationService.isAvailable()` behind `GET /translations/status`, and `ReceiptScanService.isAvailableFor()` behind
the receipt-scan status route. Today these return `false` when no provider is configured, and the UI already hides the
translate and scan buttons in that case. The pause goes into that same check (configured **and** not paused), so these
two need no middleware and no frontend work beyond the admin page. A request that gets through anyway (a tab opened
before the pause) is refused with `FEATURE_PAUSED` like every other paused feature; an unconfigured provider still
answers `TRANSLATION_NOT_CONFIGURED` / `RECEIPT_SCAN_NOT_AVAILABLE`. "Available" describes the result; "paused" names the control. The checks
become async, since the pause is read through the service cache. A third-party service added later follows the same
pattern: one availability method, with the pause checked inside it.

**Uploads and registration forms.** A registration form uploads its files through `POST /files` as they are picked,
so the pause refuses them there; the registration itself carries only ids of files already uploaded, and needs no
check of its own. Before a form with a file question, the event page shows an `uploadsPaused` status (like a
closed event's) with a button to continue, so a registrant learns before filling it in; a file question that isn't
required can still be skipped. SurveyJS draws the page's header itself, so a banner above the form would sit under
the floating header.

**Attachments.** Messages and message templates take attachments in the same request as their text. There
`refuseUploadsWhilePaused` runs after `multipart()` and refuses only a request that carries files, so text-only
messages still send. The files multer already wrote are left to the hourly tmp cleanup.

**Messages and the queue.** Pausing `messages` stops new sends. Mail that is already queued keeps going;
stopping that is what pausing the mail queue on the queue admin page is for. The two answer different incidents (a
spammer sending vs. a bad send already in flight), so this pause doesn't touch the queue.

### Left out of #731, and why

- **API tokens.** There are none in the codebase. The external services users can trigger (translation, receipt
  scanning) are pausable above. Captcha stays env-only (see above).
- **General maintenance.** A mode, not a feature, and a DB-stored pause fails exactly when it's needed (database
  trouble, migrations). It already exists at env level: `MAINTENANCE_MODE=true` answers every API request with 503
  (`#core/router/maintenance.middleware`). A read-only mode, which needs an admin bypass and a story for every write
  route, would extend that, not this.
- **Online payments.** There's no payment provider yet. Pausing `onlinePayments` is specified in
  [payments](payments.md#providers-later) and ships with phase 4 there.

## Common

Split the same way as event settings (`settings/keys.ts` for the keys, `entities/EventSetting.ts` for the API shape) and
captcha (`captcha/index.ts`):

- `common/src/feature-pause/index.ts` holds the feature list and the type derived from it. This is shared vocabulary,
  not an API resource, and both sides import it:

  ```ts
  export const PAUSABLE_FEATURES = [
    'signup',
    'registrations',
    'organizations',
    'events',
    'newsletterSignups',
    'uploads',
    'messages',
    'receiptScan',
    'translation',
  ] as const;

  export type PausableFeature = (typeof PAUSABLE_FEATURES)[number];
  ```

- `common/src/entities/FeaturePause.ts` holds what the API returns and takes:
  - `FeaturePause`: `feature` and `note` (`Translatable | null`), what everyone sees.
  - `FeaturePauseDetails`: adds `pausedAt` and `pausedBy` (`{ id, name } | null`) for administrators.
  - `FeaturePauseCreateData`: `note`.

  `FEATURE_PAUSED` (the error code) and `isPausableFeature()` sit beside the list.

## Backend

### Schema

One new table, via the `prisma-migration` skill:

```prisma
/// A row means the feature is paused; resuming deletes it.
model FeaturePause {
  /// A PausableFeature from common; rows for unknown features are ignored on read
  feature        String   @id @db.VarChar(64)
  /// ![PrismaJson.Translatable] Shown to users instead of the generic notice (phase 3)
  note           Json?    @db.Json
  pausedAt       DateTime @default(now()) @map("paused_at")
  pausedByUserId String?  @map("paused_by_user_id") @db.Char(26)

  pausedBy User? @relation("FeaturePausePausedBy", fields: [pausedByUserId], references: [id], onDelete: SetNull)

  @@index([pausedByUserId])
  @@map("feature_pauses")
}
```

The feature name is the primary key on purpose, so there's no ULID here: at most one row per feature. `note` ships with
the table, so phase 3 needs no migration.

### Module `app/featurePause`

- `FeaturePauseService` (`@injectable()`, registered in `bindContainers`):
  - `paused(): Promise<Map<PausableFeature, FeaturePause>>`, filtered to features in `PAUSABLE_FEATURES`.
  - `isPaused(feature)` reads through an in-process cache with a short TTL (~10 s). Pausing and resuming invalidate the
    local cache at once; other instances pick the change up within the TTL, which is fine for a kill switch.
  - `pause(feature, note, actor)` upserts (so a second call edits the note), `resume(feature, actor)` deletes. Both log
    the change (actor, feature, paused/resumed) through the logger. The audit log is event-scoped, so it doesn't fit;
    `pausedBy`/`pausedAt` on the row answer "who paused this".
- Routes:
  - `GET /api/v1/paused-features`: public, returns the paused features with their notes (no `pausedBy`). Like
    `GET /captcha`, the frontend loads it at boot.
  - `GET /api/v1/admin/paused-features`, `PUT /api/v1/admin/paused-features/:feature` (pause, or edit the note) and
    `DELETE /api/v1/admin/paused-features/:feature` (resume): `auth()`, `guard()` (admin-only, so 2FA is already
    required). Validates the feature against `PAUSABLE_FEATURES`.
- Middleware `pausable(feature)` in `#core` next to `captcha()`: refuses with
  `ApiError(503, …, { code: 'FEATURE_PAUSED', fault: false })` so it stays out of error reporting. 503 says
  "temporarily unavailable", which is the message.
- For conditional checks (the public branch of registrations, file questions in forms), a guard function
  `featureNotPaused(feature)` composes into the existing `guard()` trees, e.g.
  `and(registrationOpen, eventOrganizationVerified, featureNotPaused('registrations'))`.

### Wiring per feature

Add `pausable(feature)` to each route in the table above, before validation and captcha so a paused feature doesn't
spend a captcha verification. The exceptions:

- `registrations`: a second step of the route's guard, `or(hasEventPermission('event.registrations.create'),
featureNotPaused('registrations'))`, after the existing open/verified check. Managers pass; everyone else gets the 503,
  thrown so it isn't turned into a 403. A closed event still answers as before, since that check comes first.
- `newsletterSignups`: after `signupOpen`, so a newsletter without a public page still answers 404.
- `uploads` on message and template attachments: `refuseUploadsWhilePaused` after `multipart()` (see
  [Attachments](#pausable-features)).
- `receiptScan` and `translation`: inside the services' existing availability checks (see
  [External services](#pausable-features)), not as middleware.

## Frontend

- `useFeaturePauseStore` (Pinia) loads `GET /paused-features` when first used and exposes `isPaused(feature)` and
  `pauseOf(feature)`. Its axios interceptor refetches on a `FEATURE_PAUSED` response, so a tab opened before the pause
  catches up. A failed lookup counts as nothing paused: the backend still refuses, with a clear message.
- `useErrorExtractor` maps `FEATURE_PAUSED` to `service.featurePaused`, so any refused request reads "paused".
- **Entry points keep their links and show the notice where the form would be**, instead of disappearing: a visitor
  learns why rather than finding a button gone. `FeaturePausedNotice` names the instance (`APP_NAME`) and says the pause applies
  everywhere, and on organization-owned pages that the organizers didn't decide it. An administrator's note is shown
  below that text, never instead of it. It renders nothing while the feature runs.
  - Signup page: the notice replaces the form.
  - `OrganizationCreateDialog` (both "Create organization" buttons open it): the notice above the form, submit
    disabled. The form stays filled in.
  - Event page: a `paused` registration status beside `privacy`, for an open event; the manager override still shows
    the form, as the backend allows.
  - Newsletter signup page: the notice replaces the form, below the newsletter's name.
  - Create-event dialog: the notice above the first step.
  - Event messages (`ContactForm`): the `messages` and `uploads` notices above the composer; send or the attachment
    input disabled. Newsletter compose tab: the `messages` notice, send disabled.
  - Event page: an `uploadsPaused` status before a registration form with a file question, with **Continue to
    the form** for everyone: a file question that isn't required can still be skipped.
  - The translate and scan-receipt buttons follow their status endpoints.
- `FeaturePauseAdminPage.vue` at `/administration/paused-features`: every pausable feature with what pausing it stops,
  a pause/resume action, and who paused it and when. Pausing asks for confirmation. In the administration rail and the
  dashboard's section launcher; the dashboard's "Needs attention" shows "n features paused", counted from the store.
- i18n: feature names, descriptions and the paused notices in all 5 locales.

## Docs

A short page in `docs/src` for administrators: what pausing each feature stops and what keeps working (the table
above).

## Testing

- Unit: `FeaturePauseService` (unknown rows ignored, cache invalidation), `pausable()` middleware.
- Integration: per feature, the gated route returns 503 `FEATURE_PAUSED` while paused and works after resuming; the
  manager branch of registrations still passes; the admin endpoints require admin.
- E2E: pause `signup` in the admin page, check the signup page shows the notice.

## Phases

1. **Done.** Common list, schema, service, middleware, public + admin endpoints, admin page. Wire `signup`,
   `organizations`, `newsletterSignups`, `registrations` (the spam vectors).
2. **Done.** The capacity and cost levers: `events`, `uploads`, `messages`, `receiptScan`, `translation`.
3. **Done.** The admin-written, translatable note per pause ("Registrations are paused until Monday"), entered when
   pausing and editable while paused, shown below the paused notice.

## Open questions

- Should pausing `uploads` also refuse uploads by event managers (message attachments, receipts), or only anonymous
  ones? The plan says all, because the usual reason to pause it (storage full, malware scanning down) applies to
  everyone. Implemented as planned.
- Should pausing `newsletterSignups` also block manager-side import? The plan says no: pausing `messages` already
  stops an imported list from being mailed. Implemented as planned.
