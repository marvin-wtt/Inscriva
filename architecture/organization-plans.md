# Organization Plans — Design & Plan

**Status:** planned, not implemented. Tracks #729. Replaces the abandoned `feat/event-billing` branch (`PriceModel`, `PriceModelOffer`, `EventBill`).

**Every organization is on exactly one plan, and the plan decides which features the organization may use.** A system
administrator defines plans and moves organizations between them. Plans charge nothing today. They are where prices
could go later, but nothing in this design assumes that will happen.

The first and only feature in v1 is **newsletters**.

## Why this design

- **Plans, not per-organization switches.** "Organization X may send newsletters" is a flag on X today, but it turns into
  a contract term as soon as plans carry a price. A named plan says "these organizations get the same thing" in one
  place. An exception for one organization is a plan of its own, which also makes it visible.
- **Plans live in the database, features live in code.** An administrator can create a "Partner" plan without a deploy.
  Adding a feature is one entry in `common` plus a guard on a route, with no migration, the same way pausable features
  work ([feature-pauses](./feature-pauses.md)).
- **Gate the outward action, not the data.** As with verification and pauses: without the feature, an organization
  can't create a newsletter, send one, or gain subscribers. Reading, exporting, editing and deleting keep working,
  and nothing stored is touched. Confirm and unsubscribe links always work, because a recipient's right to leave
  doesn't depend on the sender's plan.
- **A downgrade loses nothing.** It is reversible: moving the organization back to a plan with the feature restores
  everything as it was. There's no cleanup job and no destructive unpublish.
- **Not the same as a pause.** A pause is an instance-wide kill switch that answers 503 ("temporarily"). A plan is a
  per-organization entitlement that answers 403 with its own code ("not included"). Both are checked, and a pause wins,
  since it applies to everyone.
- **Independent of verification.** Verification decides whether an organization is trusted. The plan decides what it
  gets. An unverified organization on a plan with newsletters still can't send. Each rule keeps its own guard and
  its own message.
- **Organization admins see their plan; they can't change it.** Choosing a plan is an administrator action now. If
  prices ever arrive, choosing becomes a contract change that the organization accepts (see [Later](#later-not-in-scope)).

## Scope

### Features in v1

| Feature       | Without it, refused                                                                                          | Keeps working                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `newsletters` | `POST /newsletters`; sending newsletter messages; public signup; manager add, import and resend-confirmation | viewing, editing, exporting and deleting newsletters and subscribers; confirm and unsubscribe links |

Moving a newsletter to another organization (`PATCH /newsletters/:id/organization`) is an administrator action and is
not gated. The newsletter just follows its new organization's plan.

### Candidate features and limits (not in v1)

Suggested as future plan entries, roughly in order of how naturally they fit a plan:

| Entry                      | Kind    | Why it fits a plan                                                                                     |
| -------------------------- | ------- | ------------------------------------------------------------------------------------------------------ |
| `receiptScan`              | feature | Each scan costs money (Azure Document Intelligence). Goes into `isAvailableFor()` like the pause does. |
| `translation`              | feature | Each call costs money (DeepL/Google). Same pattern, behind `GET /translations/status`.                 |
| `maxActiveEvents`          | limit   | The capacity lever per organization. Checked on `POST /events`, never on existing events.              |
| `storageQuotaMb`           | limit   | Storage is the most likely real cost. Checked on upload, over the organization's files.                |
| `monthlyMessageQuota`      | limit   | Mail volume (event messages and newsletters), which costs money and reputation. Checked on send.       |
| `maxNewsletterSubscribers` | limit   | Scales with `newsletters`. Checked when subscribers are added, never by removing anyone.               |
| `payments` (when it ships) | feature | The ledger and treasurer workflow are a natural "extended" feature.                                    |

Deliberately **not** plan-gated:

- **Registrations per event.** Refusing a registrant because of the organizer's plan punishes the wrong person and
  contradicts "don't refuse registrations for configuration problems". If a limit is ever needed, it belongs at event
  setup (`maxParticipants` capped by the plan) where the organizer sees it.
- **Security and privacy features** (2FA, captcha, data export, deletion). They aren't something to upsell.

v1 ships only boolean features, but the stored shape leaves room for limits (see [Common](#common)).

## Common

`common/src/plans/index.ts`, beside `feature-pause/`:

```ts
export const PLAN_FEATURES = ['newsletters'] as const;
export type PlanFeature = (typeof PLAN_FEATURES)[number];

/** A feature a plan doesn't mention yet (added after the plan was saved) reads as this. */
export const PLAN_FEATURE_FALLBACK: Record<PlanFeature, boolean> = {
  newsletters: false,
};

export const PLAN_FEATURE_UNAVAILABLE = 'PLAN_FEATURE_UNAVAILABLE';
```

`common/src/entities/OrganizationPlan.ts`:

- `OrganizationPlan`: `id`, `name` (`Translatable`), `description` (`Translatable | null`), `features: PlanFeature[]`
  (the enabled ones; the list form is what every reader needs), `isDefault`.
- `OrganizationPlanDetails` (administrators): adds `organizationCount`, `createdAt`, `updatedAt`.
- `OrganizationPlanCreateData` / `UpdateData`: `name`, `description`, `features`.

Exposed to the UI:

- `Organization.plan: { id, name, features }`.
- `OrganizationAccess.features: PlanFeature[]` in the profile, so the newsletter buttons know without another request.
- `Newsletter.organizationFeatures: PlanFeature[]`, as `Newsletter` already carries `organizationVerificationStatus`.
  Newsletter managers who aren't members of the organization need it too.

## Backend

### Schema

Via the `prisma-migration` skill. `Organization.planId` is `NOT NULL`, so the migration needs the `--create-only`
backfill.

```prisma
model OrganizationPlan {
  id          String   @id @unique(map: "organization_plans_id_unique") @default(ulid()) @db.Char(26)
  /// ![PrismaJson.Translatable]
  name        Json     @db.Json
  /// ![PrismaJson.Translatable]
  description Json?    @db.Json
  /// Every PlanFeature as a key, boolean values today; unknown keys ignored on read.
  /// Leaves room for limits later (`{ "maxActiveEvents": 5 }`).
  /// ![PrismaJson.PlanEntitlements]
  entitlements Json    @db.Json
  /// `true` or `NULL`: the unique index allows at most one default.
  isDefault   Boolean? @unique(map: "organization_plans_is_default_unique") @map("is_default")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime? @updatedAt @map("updated_at")

  organizations Organization[]
  changes       OrganizationPlanChange[]

  @@map("organization_plans")
}

/// Which plan an organization was on, and from when. Prices, if they ever come, are billed by these periods.
model OrganizationPlanChange {
  id              String   @id @default(ulid()) @db.Char(26)
  organizationId  String   @map("organization_id") @db.Char(26)
  planId          String   @map("plan_id") @db.Char(26)
  changedByUserId String?  @map("changed_by_user_id") @db.Char(26)
  changedAt       DateTime @default(now()) @map("changed_at")
  note            String?  @db.Text

  organization Organization     @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  plan         OrganizationPlan @relation(fields: [planId], references: [id], onDelete: Restrict)
  changedBy    User?            @relation(fields: [changedByUserId], references: [id], onDelete: SetNull)

  @@index([organizationId, changedAt])
  @@map("organization_plan_changes")
}

// Organization
planId String @map("plan_id") @db.Char(26)
plan   OrganizationPlan @relation(fields: [planId], references: [id], onDelete: Restrict)
```

- **Restrict** on `planId`: a plan with organizations on it (or in their history) can't be deleted. Moving them first
  is a deliberate step. A plan that was ever used stays, and the admin page can hide it later if lists get long.
- **One default plan**, which new organizations get. It can't be unset, only moved to another plan, so organization
  creation never fails for lack of a plan.
- **`Code`: `OrganizationPlan`, UI: "Plan".** A bare `Plan` model would collide with program planning in conversation
  and in search.

### Migration and backfill

The migration SQL inserts two plans with fixed ULIDs:

- **Basic** (default): `{ "newsletters": false }`
- **Extended**: `{ "newsletters": true }`

Every existing organization goes to Extended, each with an `OrganizationPlanChange` row (`changedByUserId` null, note
"Initial plan"), so nothing changes for anyone already on the instance. Organizations created afterwards get Basic.
Names are seeded in all 5 locales, and administrators can rename them.

### Module `app/organizationPlan`

- `OrganizationPlanService` (`@injectable()`, in `bindContainers`):
  - `featuresOf(plan)`: parses `entitlements`, ignores unknown keys, and fills missing features from
    `PLAN_FEATURE_FALLBACK`. That is the only place stored JSON becomes `PlanFeature[]`.
  - `hasFeature(organizationId, feature)`. Plans are few and rarely change, so all plans are cached in-process with a
    short TTL (~10 s), invalidated locally on write, as `FeaturePauseService` does.
  - CRUD, `setDefault(planId)`, and `assign(organizationId, planId, actor, note)`, which updates `planId` and writes the
    change row in one transaction and logs it.
- Guards in `organization-plan.guard.ts`. They throw `ApiError(403, …, { code: PLAN_FEATURE_UNAVAILABLE, fault: false })`
  so the client gets the code and not a bare 403 (the `featureNotPaused` pattern):
  - `organizationHasFeature(feature)`, for `req.model('organization')` (after `organizationFromBody()`).
  - `newsletterOrganizationHasFeature(feature)`, for `req.modelOrFail('newsletter').organization`. The newsletter
    binding includes `organization.plan`, so the check needs no extra query.
- Routes, all `auth()` + bare `guard()` (system administrators only):
  - `GET/POST /admin/organization-plans`, `PATCH/DELETE /admin/organization-plans/:planId` (`DELETE` answers 409 while
    referenced), `PUT /admin/organization-plans/:planId/default`.
  - `PUT /organizations/:organizationId/plan` `{ planId, note? }`, and `GET /organizations/:organizationId/plan-changes`.

### Wiring `newsletters`

Next to the existing `newsletterOrganizationVerified` checks, as an extra `and(...)` step:

| Route                                                     | Guard added                              |
| --------------------------------------------------------- | ---------------------------------------- |
| `POST /newsletters`                                       | `organizationHasFeature('newsletters')`  |
| `POST .../messages` (send)                                | `newsletterOrganizationHasFeature(...)`  |
| `POST .../subscribers`, `/import`, `/resend-confirmation` | `newsletterOrganizationHasFeature(...)`  |
| public signup (`newsletter-signup.routes.ts`)             | folded into `newsletterPublicSignupOpen` |

The public signup counts as "signup closed", like an unverified organization, so a visitor sees no reason that is only
the organizer's business. Confirm, unsubscribe and every read, edit and delete route stay unguarded.

Order: pause, then verification, then plan. That way an unverified organization is told about verification first,
which is the step it can act on.

### Notification

`assign()` enqueues an `OrganizationPlanChangedMessage` (in `organization.messages.ts`, beside the verification mails)
to the organization's `ADMIN` members: the new plan's name, the features gained and lost, the administrator's note if
any, and a link to the organization settings. Like the other organization mails it is enqueued, never awaited, members
with an unaccepted invitation are skipped, and the administrator who made the change isn't notified. The backfill and
the default plan at creation send nothing. The table under
[Notifications](./organizations.md#notifications) gets a row.

## Frontend

- **Organization settings**: a read-only "Plan" card with the plan's name, description and what it includes, plus
  "Contact the administrators to change your plan".
- **Organization newsletters page**: without the feature, the create button stays, opens nothing, and the page shows a
  notice ("Newsletters aren't included in this organization's plan"). It doesn't disappear, as with pauses.
- **Newsletter page**: send and add-subscriber controls disabled, with the same notice. The lists stay usable.
- `useErrorExtractor` maps `PLAN_FEATURE_UNAVAILABLE` to `organization.plan.featureUnavailable`.
- A composable `useOrganizationFeature(organizationId, feature)` reads `profile.organizationAccess` or the
  newsletter's `organizationFeatures`. System administrators see the controls as everyone does; their bypass is
  changing the plan.
- **Administration**:
  - `OrganizationPlanAdminPage.vue` at `/administration/plans`: the plans with their features and organization
    counts, a create/edit dialog (translatable name and description, a toggle per feature), make default, and delete
    while unused. It goes in the administration rail and the dashboard launcher.
  - `OrganizationAdminPage.vue`: a plan column and filter, and a "Change plan" action (plan select plus optional note,
    with a confirmation that names the features gained or lost). The organization's detail shows the change history.
- i18n: feature names and descriptions, notices and admin strings in all 5 locales (de informal).

## Docs

- `docs/src`: a short page for organization admins ("What your plan includes", what happens to newsletters without it)
  and a section in the administrator docs on managing plans.
- `architecture/organizations.md`: a short "Plans" section that links here.

## Testing

Behaviour only:

- Unit: `featuresOf` (unknown keys ignored, missing feature falls back), the guards' 403 code, and the single-default
  rule in `setDefault`.
- Integration: each gated newsletter route refuses with `PLAN_FEATURE_UNAVAILABLE` on Basic and works on Extended;
  unsubscribe and confirm work on Basic; a pause still answers 503 first; deleting a used plan answers 409; organization
  creation assigns the default without a mail; changing the plan mails the other organization admins; plan admin
  routes require a system administrator.
- E2E: an administrator moves an organization to Basic, and its newsletter page shows the notice with send disabled.

## Delivery

One PR: schema and backfill, module, newsletter wiring, organization and admin UI, docs. The pieces aren't useful
apart, and the backfill keeps current behaviour, so nothing changes for anyone until an administrator moves an
organization.

## Later (not in scope)

- **Prices.** A plan may get a price (and currency, tax treatment) once that's decided. Organization admins can't be
  moved onto a paid plan without agreeing. At that point the assignment becomes an offer that an organization admin
  accepts, versioned like the [legal agreements](./legal-agreements.md), and `OrganizationPlanChange` is already
  the period record a bill would be built from. Invoices follow the decisions recorded for the old billing branch
  (their own records, uploaded first, generated later).
- **Limits.** The candidates above. Each one is a key in `entitlements`, a fallback in `common`, and a check at the
  outward action.
- **Self-service plan choice** by organization admins, once there's something to choose between.

## Decisions

Made 2026-12-21:

1. New organizations get **Basic** (no newsletters). Newsletters are granted by an administrator.
2. **Every existing organization** is migrated to Extended, not only those that own a newsletter.
3. Organization admins **are emailed** when their plan changes (see [Notification](#notification)).
