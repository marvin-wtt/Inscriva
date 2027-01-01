# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Inscriva is a full-stack web application for managing event registrations — camps, seminars, workshops, and similar events — covering forms, participants, room assignments, email notifications, and multi-language content.

## Repository Structure

npm workspaces monorepo with five workspaces:

- **`common/`** – Shared TypeScript types, entities, form definitions, and permissions (must build first)
- **`backend/`** – Node.js/Express 5 REST API (TypeScript, Prisma, InversifyJS, driver-based queues, croner scheduler)
- **`frontend/`** – Vue 3/Quasar SPA (TypeScript, Pinia, SurveyJS, vue-i18n)
- **`docs/`** – User documentation (VitePress; pages in `docs/src/`), served by the backend at `/docs`; English only,
  so exempt from the all-locales rule. Internal design documents live in **`architecture/`**, not here
- **`e2e/`** – Playwright end-to-end tests (desktop + mobile device projects)

## Commands

### Root

```bash
npm install
npm run build                                        # Build all workspaces
npm run lint --workspaces --if-present
npm run format:check --workspaces --if-present
```

### Backend

```bash
npm run dev --workspace backend                      # Dev server with hot reload
npm run build --workspace backend
npm run test --workspace backend                     # Unit + integration tests
npm run test:unit --workspace backend
npm run test:int --workspace backend
npm run lint --workspace backend
npm run format --workspace backend

# Single test file (unit) — `--` forwards the path to vitest, `run` disables watch mode
npm run test:unit --workspace backend -- run tests/unit/path/to/test.ts
# Single test file (integration) — `test:int` loads `.env.test` (CI's own env
# wins); the suite prints only at the end when not in a terminal
npm run test:int --workspace backend -- run tests/integration/path/to/test.ts

# Database
npm run db:migrate --workspace backend               # Apply Prisma migrations
npm run db:seed --workspace backend
npm run db:reset --workspace backend                 # DESTRUCTIVE — drops and recreates
npm run db:studio --workspace backend                # Prisma Studio GUI
```

### Frontend

```bash
npm run dev --workspace frontend                     # Quasar dev server
npm run build --workspace frontend
npm run test --workspace frontend                    # CI mode
npm run test:unit --workspace frontend               # Watch mode
npm run lint --workspace frontend
npm run format --workspace frontend

# Single test file
npm run test:unit --workspace frontend -- run src/path/to/test.ts
```

### Docs

```bash
npm run dev --workspace docs                         # VitePress dev server
npm run build --workspace docs                       # Static build; fails on dead links
```

The backend serves the build at `/docs` (`backend/src/routes/docs.ts`); without one, `/docs` falls through to the SPA.
Link to a page from the app with `docsUrl('section/page')` as a plain `href`, never the router.

### E2E

```bash
npm run test --workspace e2e                         # Start backend + run Playwright (needs a build + services)
npm run dev --workspace e2e                          # Start Docker services + Playwright UI
```

### Verification

Prefer the WebStorm MCP tools over shelling out: `mcp__webstorm__get_file_problems`
for inspections/type errors on a file you just changed, `mcp__webstorm__lint_files`
for ESLint. Reach for `npm run lint`/`typecheck` when checking a whole workspace,
or when the IDE isn't connected.

Before opening a PR, `/verify` runs the same gates CI does.

## Local Services (Docker)

```bash
docker compose -f backend/docker-compose.yml --profile dev up -d
```

Starts: PostgreSQL 18 (port 5432), Redis 7 (port 6379), MailDev (web: 1080, SMTP: 1025).

Integration tests use a separate DB on port 5433 and run in parallel, one database per worker
(`<database>_1` … `_N`, created by `tests/integration/global-setup.ts`; `INTEGRATION_WORKERS=1` runs serially).

## Architecture

Detailed conventions live next to the code they govern and load when a file there
is opened. Read the relevant one before changing that workspace:

- **`backend/CLAUDE.md`** — modules & DI, request flow, database, auth, permission
  scopes, email, queues & scheduler, organizations, realtime (SSE), the `#*` alias
- **`frontend/CLAUDE.md`** — Pinia/API conventions, i18n, MD3 styling and tokens
- **`architecture/*.md`** — the full designs (e.g. `organizations`, `live-updates-plan`,
  `country-groups`, `pricing`, `privacy`, `payments`, `finances`, `admin-access`)
- **Nested `CLAUDE.md` files** in `backend/src/`: `core/permission`, `core/queue`, `core/metrics`, `core/seo`, `app/organization`
- **`docs/src/self-hosting/postgres.md`** — moving an install from MySQL / MariaDB (`db:import-mysql`)

### Skills

Multi-step procedures are packaged as skills — invoke them instead of
reconstructing the steps:

- **`add-permission`** — a new scoped RBAC permission, end to end
- **`add-realtime-resource`** — wiring a resource into the SSE stream
- **`prisma-migration`** — schema changes, backfills, and data migrations
- **`add-captcha`** — bot protection for an anonymous endpoint, or a new captcha driver
- **`verify`** — the gates CI runs, before a PR

### Hooks

`.claude/hooks/` runs on every session: Prettier after each write, an i18n
completeness check after touching translations, and approval prompts before
destructive commands or edits under `database/migrations/`. The Prettier hook only
covers Write/Edit — run `npx prettier --write` on files changed through Bash (sed,
scripts) before finishing.

## Testing

- **Unit tests** (backend): mock dependencies with `vitest-mock-extended`; no real I/O
- **Integration tests** (backend): require PostgreSQL; `tests/integration/global-setup.ts` creates and migrates the databases first
- **E2E** (Playwright): prefer `data-test` attributes for selectors (`page.getByTestId()`); use `support/maildev.ts` (
  MailDev REST API) for email assertions and `otplib` for TOTP code generation; suite runs `workers: 1` against a shared
  database, truncated/reseeded per test; desktop (Chromium/Firefox/WebKit) and mobile (Pixel 7/iPhone 14) device
  projects defined in `e2e/playwright.config.ts`

## Key Pitfalls

1. **Build order**: always build `common` before `backend` or `frontend`
2. **ULID keys**: all PKs are ULID strings — never integers
3. **Prisma migrations**: plan them with `prisma migration plan`; never edit one that has already been applied. A migration
   changes the schema and its rows in one transaction (skill: `prisma-migration`). The PostgreSQL `init` migration is the baseline; the MySQL history before it is gone, and old
   installs move over with `db:import-mysql`
4. **i18n**: add translation keys to all 5 locale files
5. **Type imports**: use `import type` for type-only imports (ESLint enforced)
6. **InversifyJS**: every new service needs `@injectable()` and registration in `bindContainers`
7. **Permissions**: use RBAC guards, not manual role checks (skill: `add-permission`)
8. **Organizations**: events and newsletters need an `organizationId`; an unverified org's events are hidden and refuse
   registrations and its newsletters refuse to send or take new subscribers (each one is mailed a confirmation), but
   that is gated at the outward-facing action — don't add write-time publication gates. Org `ADMIN`s hold only
   `ORGANIZATION_EVENT_PERMISSIONS` on their org's events and `ORGANIZATION_NEWSLETTER_PERMISSIONS` on its newsletters —
   never registrations, never subscribers
9. **MD3 colors**: style with `var(--md3-*)` tokens (never hardcoded hex/light-dark colors); use `<m-btn>`/`<m-toolbar>`
   and `.rounded-*`/`.elevation-*` utilities. A bug in the `@inscriva/quasar-repaint-md3e` theme itself is fixed in
   that package, not worked around in app CSS
