# Plan: PostgreSQL and Prisma 8

Status, 2027-01-01: both parts are implemented and pass CI. Part A is #766, part B is #768. Open
before the merge: the [production import](#a5-verify). Planned on `main` at `328f3994c` (after v1.12.0).

## Decisions

1. **PostgreSQL first, then Prisma 8, both released together as 2.0.** Each is its own PR into `v2`, so
   PostgreSQL is tested on Prisma 7 before the queries change. One release means one break for every
   install, and no install ever runs PostgreSQL on Prisma 7, so there is no migration history to hand
   over. The price: a fault after the cutover can come from either change, and `main` must stay quiet
   meanwhile, as each query changed there is rewritten by hand for `v2`.
2. **Reuse `refactor/postgresql`, on a new branch from `main`.** Squash-merge it instead of
   continuing on it or rewriting it.
3. **Regenerate its init migration and schema** from today's `main`. Those two are out of date.

### Why reuse the branch

It is 410 commits behind, but a trial merge conflicts in only 26 files, and most of those are
docs, config and the `EmailSchema` imports. What it contains is the hard part, and still applies:

- the import script (`import-mysql.ts`): one transaction, dry run, shape and row count checks
- lowercased emails, `mode: 'insensitive'`, null ordering, UTC sessions
- structural JSON comparison, since `jsonb` does not keep key order
- locking instead of `Serializable` for registrations and privacy notices
- CI, Compose, test reset and the cutover guide

The branch's own history (23 commits, 9 of them merges) is not worth keeping.

## Part A: PostgreSQL on Prisma 7

### A1. Port the branch

- [x] Branch `refactor/postgres` from `main`, then `git merge --squash origin/refactor/postgresql`
- [x] Resolve the conflicts. For deleted MySQL migrations, keep the deletion
- [x] `schema.prisma`: start from `main`'s and convert it
  - `DateTime` → `Timestamp`, unsigned ints → `Integer`/`SmallInt`, long texts → `Text`, drop `@db.Json`
  - drop the `map: "…_foreign"` names on `@@index`: they equal the foreign key names, which
    Prisma 8 rejects
- [x] Delete all MySQL migrations and generate one new `init`
- [x] Remove `turndown`, `@types/turndown`, and the tests and `tsconfig.test.json` entries of deleted migrations

### A2. Convert what `main` added since

The branch has never seen this code, and most of it merges without a conflict:

| Where                                             | Change                                                                                          |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `internal-field.definitions.ts`                   | `LOCK IN SHARE MODE` → `FOR SHARE`                                                              |
| `registration.service.ts`, internal field values  | `JSON_CONTAINS*` / `JSON_REMOVE` → `jsonb` operators; `jsonPath()` changes with them            |
| `registration.service.ts`, create                 | Recheck the branch's lock-based version: `main` now also copies proof files in that transaction |
| `core/database/errors.ts`                         | MariaDB error numbers → SQLSTATE (`40001`, `40P01`, `55P03`, `53300`)                           |
| `database.client.ts`                              | Keep `main`'s metrics and slow query log, swap only the adapter                                 |
| `data-migrations/runner.ts`                       | `DATABASE()` and backticks; empty the baseline list                                             |
| Newer email inputs                                | `EmailSchema` wherever an address is stored for lookup, not for contact or reply-to addresses   |
| `database-metrics.test.ts`, error middleware test | `SLEEP` → `pg_sleep`, new error codes                                                           |

Then audit three things that fail silently:

- [x] **Case**: MariaDB compared and sorted all text ignoring case. Check every `@unique` text
      column, `contains` filter and `orderBy` on names, not only emails
- [x] **Nulls**: PostgreSQL sorts them last ascending; check each `orderBy` on a nullable column
- [x] **Failed statements**: PostgreSQL aborts the whole transaction, so a unique violation
      caught _inside_ one no longer recovers. Check each `P2002`/`P2003` catch

### A2b. Concurrency review

Every transaction was read against the ways PostgreSQL differs from MariaDB:

| Difference                                 | Outcome                                                                         |
| ------------------------------------------ | ------------------------------------------------------------------------------- |
| Reads don't lock without `Serializable`    | Proof files are locked explicitly while a registration copies them              |
| No gap locks: a waiting delete misses rows | Event deletion locks the finance row first; replaced lists accept it, see below |
| A waiting update misses rows, too          | A finished upload locks the file before it marks the copies                     |
| Foreign keys take `KEY SHARE`              | Conflicts with `FOR UPDATE` as needed: purge and registration exclude another   |
| Each statement has its own snapshot        | Capacity, counters and one-time tokens decide under a row lock or in one write  |
| An error aborts the transaction            | No unique or foreign key error is caught inside one                             |

Accepted: two resizes of one room can add beds twice, and two internal fields created at once with the same
label fail for one caller (commit `0e70e808e`). Two saves of one list within milliseconds (chore members, roommate preferences, attached
files, recovery codes) can keep both lists. That is visible and easy to correct, and a lock would
only drop one of them silently.

Not caused by the move, and still open: two requests at once can remove the last two directors of an
event, the last two admins of an organization, or archive its last two funds.

### A3. Importer

Pinned to v1.13.0, assuming that is the release that ships the migrations on `main`. Tested with
seeded data from `main`: all 59 tables, dry run and import.

- [x] Pin it to the last MariaDB release: its last schema migration and all its data migrations.
      Do this last, since any migration merged to `main` meanwhile changes the pin
- [x] Recheck the list of email columns against the new tables
- [x] Leave out `\u0000`, which PostgreSQL refuses
- [ ] Check in the source: zero dates, which PostgreSQL refuses too. The dry run in A5 shows them

### A4. Docs and tooling

- [x] `docs/src/self-hosting/*` (backup, configuration, Coolify, installation), `compose.yaml`,
      `compose.example.yaml`, `CONTRIBUTING.md`, the `CLAUDE.md` files, `verify`, `prisma-migration` skill
- [x] Publish the upgrade guide in `docs/src/self-hosting/`, since other installs need it too

### A5. Verify

- [x] Build, typecheck, lint, unit tests; integration and E2E in CI
- [x] `prisma migrate diff` from migrations to schema is empty
- [x] Concurrent registrations for the last free place, and two workers polling the queue
- [ ] **Full import of a restored production backup**, timed, then a check of events,
      registrations, finances and files. This is the gate for merging

### A6. Merge

Merge into `v2` once A5 is done. The cutover follows part B, see [Release](#release-20).

## Part B: Prisma 8

This is a rewrite of the data layer, not a version bump. `PrismaClient`, `findMany({ where, include })`
and the `P2002` codes no longer exist.

| Size on `main` today      | Files | Lines with model calls |
| ------------------------- | ----- | ---------------------- |
| `backend/src`             | 62    | 574                    |
| `backend/tests`           | 65    | 643                    |
| Seeders, factories, tools | 44    | 88                     |

### What stands in the way

- **Shared transactions.** Prisma 7 and 8 use separate clients, and `transactional()` lets every service
  join the caller's open transaction; 38 files open one. That rules out going module by module.
- **Typed JSON** needs a small extension of our own. The 36 `/// ![…]` annotations are comments that
  `prisma-json-types-generator` patches into the generated client, which Prisma 8 no longer has. See
  [Typed JSON](#typed-json).
- **Parallel queries in a transaction** are refused while a multi-statement write runs. `FileService` and
  `PayoutService` use `Promise.all` on a transaction.
- **No filters inside JSON, nor list filters**: event countries and the audit log's `subjectId` become
  raw SQL. The event name search, clearing an internal field and the connection checks stay raw.
- **Row locks are built in**: the 13 raw `FOR UPDATE` / `FOR SHARE` queries become `forUpdate()` and
  `forShare()`. They can't be combined with `include()`: lock first, then read.
- **`@db.Date` reads as a string**: `dateOfBirth` and the date of one other model.
- **Error codes** become SQLSTATE; `errors.ts` already holds most of that, so move the remaining
  direct `P20xx` checks there during part A.
- **Data migrations**: Prisma 8 has its own migration format, which changes rows
  in the same transaction as the schema. `runner.ts` is gone; the `prisma-migration` skill describes
  the new way.

### Typed JSON

Prisma 8 types JSON natively only through value objects (`type X { … }`): a fixed set of keys, with a
CHECK that refuses any other. That rules out `Translatable`, `PerGroup<T>` and
`Record<string, unknown>`, which are 27 of the 36 annotations. The five arrays could become native
lists; the other four may fit in part.

**Solved by our own extension**, `src/core/database/typed-json.ts`. It keeps the columns `jsonb`, the
schema in PSL and the `PrismaJson` namespace, and types at compile time only, as before. The types are
listed there by name and used as `name json.Translatable`: Prisma 8.0.1 refuses a type expression as an
argument, since `jsonb` declares no parameters. The cost is upkeep, since Prisma expects the extension
interface to keep changing.

| Alternative                             | Why not                                                                                                |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `prisma-orm-extension-typed-json` (MIT) | Does exactly this, but is pinned to `8.0.0-rc.5`. Use it if it has caught up, else start from its code |
| `@prisma/orm-extension-arktype-json`    | Needs a TypeScript contract, which has no value objects on PostgreSQL; one bad row fails the query     |
| `hstore`                                | Flat text maps only, values are `string \| null`, and every install must enable it                     |
| Casts in the services                   | A wrong cast goes unnoticed                                                                            |

### Steps

Everything on one branch from `v2`, merged as one PR. No side-by-side phase: the two clients can't
share a transaction.

- [x] **B1. Port one small module first**: rooms. Typed JSON, transactions, row locks, metrics and error
      codes work, and Prisma 8 accepts the database our migrations build. The contract doesn't mention
      the name collations, so that check says nothing about them. To watch in B3:
  - `updateFirst` and `deleteFirst` return `null` for a missing row where Prisma 7 threw
  - a nested create refuses an empty list
  - Prisma 8 errors carry the SQLSTATE
  - no sorting by a boolean; use `sortable` from `expressions.ts`
  - a pool we create needs its own `error` listener, or a lost connection ends the process
  - a refined to-one include is typed nullable even when the relation is required
- [x] **B2. Settle the schema**: the `jsonb` columns stay as they are, so the importer keeps copying them
      unchanged. Only two queries look inside one (event countries, audit details); they become raw
      expressions
- [x] **B3. Port** the other modules, the queue, seeders, factories and tests. Services use `models()` and
      `ormTransaction()` from `orm.client.ts`
  - [x] Rooms, beds, roommate wishes, notes, tasks, tokens, settings, feature pauses, chores, programme
  - [x] Second factor: TOTP, passkeys, recovery codes, sessions
  - [x] Newsletters
  - [x] Finance
  - [x] Events, registrations, files, internal fields, messages, table templates, retention
  - [x] Users, organizations, legal, admin access, audit, queue. `src` no longer queries with Prisma 7
  - [x] Run the integration tests as they are: still on Prisma 7, they check the port independently
  - [x] Seeders, factories, tests
- [x] **B4. New first migration** in Prisma 8's format, replacing the Prisma 7 ones. It builds the same
      columns, constraints, indexes, enums and name collations. A migration can't run TypeScript over
      rows, as `runner.ts` did: complex JSON changes need SQL
- [x] **B5. Port the importer**: it ran only raw SQL, so it now uses the `pg` driver
- [x] **B6. Rename `backend/prisma` to `backend/database`**: the folder also holds seeders, factories and
      scripts
- [x] **B7. Remove Prisma 7**, its adapter and `prisma-json-types-generator`
- [ ] **B8. Repeat A5**: queries, schema and importer all changed. CI passes, and the importer moved a
      seeded v1.13.0 database; the production import is open

## Release 2.0

1. Hold migrations on `main` from the last MariaDB release on (v1.13.0); a new one changes the importer's pin
2. Merge `v2` as a breaking change. The image contains the importer
3. Stop the app, back up, migrate the empty PostgreSQL database, dry run, import, start
   - Production follows the Coolify steps in `postgres.md`, except that merging the release PR deploys
     by itself: do steps 1–5 before the merge, which then takes the place of the deploy in step 6
   - It needs no pinned `TAG`: `latest` is 2.0.0 then. After a rollback, set it to `latest` again, or later
     releases won't deploy
4. Rollback: point `DATABASE_URL` and `TAG` back at MariaDB. Anything written since is lost, so
   check thoroughly before reopening
5. Two to four weeks later: remove `mariadb`, the importer and `db:import-mysql`, and delete the old database

## What was checked before the start

- Trial merge of the branch into `main`: 26 conflicts
- `main`'s schema, converted by script: Prisma 7 generates a PostgreSQL init from it (59 tables, 28
  enums), and Prisma 8.0.1 emits a contract from it once the index names above are dropped
- Since then, CI runs everything against PostgreSQL 18 on Prisma 8
- **Not checked**: an import of production data

Sources: [release status](https://www.prisma.io/docs/orm/release-status),
[coming from Prisma 7](https://www.prisma.io/docs/orm/coming-from-prisma-orm-7),
[side-by-side guide](https://www.prisma.io/docs/guides/upgrade-prisma-orm/postgresql-incremental),
[transactions](https://www.prisma.io/docs/orm/fundamentals/transactions),
[value objects](https://www.prisma.io/docs/orm/contract-authoring/psl-syntax#value-objects),
[arktype-json](https://www.prisma.io/docs/orm/extensions/arktype-json),
[typed-json](https://github.com/omar-dulaimi/prisma-orm-extension-typed-json)
