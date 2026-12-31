---
name: prisma-migration
description: Change the Prisma schema safely — planning a migration, backfilling a required column, and data changes. Use whenever backend/database/contract.prisma changes or a migration needs editing.
---

# Prisma schema changes

Migrations are Prisma 8's. Each is a folder in `backend/database/migrations/app/`:
`migration.ts` is the source, `ops.json` the SQL it generates and the only part a
deploy runs. `snapshots/` holds the schema each migration ends at. Commit all of it.

## The rules that bite

1. **Never edit a migration that has already been applied.** Databases that ran it
   refuse or miss the change. A PreToolUse hook asks before any write under
   `database/migrations/` for this reason.
2. **Never edit `ops.json`, `migration.json` or `snapshots/`.** Hashes cover them.
   Edit `migration.ts`, then run it to write them again.
3. **The schema stands twice** until Prisma 7 is gone: change `contract.prisma` and
   `schema.prisma` together. CI compares both with the migrations.
4. Primary keys are ULID strings (26 chars), never integers. Multilingual fields
   are JSON columns.

## Normal change

From `backend/`, after editing both schema files:

```bash
npx prisma contract emit
npx prisma7 generate
npx prisma migration plan --name <descriptive_name> --from <latest folder in migrations/app>
npm run db:migrate
```

Without `--from` the plan is refused, as we keep no `db` ref. `plan` also refuses
to lose data until told what is meant: `--rename Model.old:Model.new` or
`--delete Model.field`. Read the statements it prints before applying them.

## A new required column, or changing rows

Add `--backfill Model.field` to `plan`. The migration then adds the column, runs
your update and makes the column required, all in one transaction. Replace the
`placeholder(...)` calls in `migration.ts`:

```ts
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import { typedJsonRuntime } from '../../../../src/core/database/typed-json.ts';

const { sql: db } = postgres({
  contract: contractFromJson<End>(endContract),
  extensions: [typedJsonRuntime],
});

// in `dataTransform`: `check` finds rows still to do, `run` changes them
check: () => db.public.users.select('id').where((row, fns) => fns.eq(row.nickname, null)).limit(1),
run: () => db.public.users.update((row) => ({ nickname: row.locale })).where((row, fns) => fns.eq(row.nickname, null)),
```

Then run it, which writes `ops.json`, and apply it:

```bash
node database/migrations/app/<folder>/migration.ts
npm run db:migrate
```

Rows are changed by SQL only; a migration can't load them and compute in
TypeScript. If the query builder can't express a change, stop and ask the user.

What the contract can't express (collations) goes into a `rawSql` step with a
postcheck; the `init` migration has an example.

## Verifying

```bash
npx prisma migration check     # files and hashes, offline
npx prisma db verify --strict  # the database matches the contract
```

CI's `verify-migrations` job runs both on a database migrated from empty.

`npm run db:reset --workspace backend` drops everything in the database and
migrates it again. The destructive-command hook will ask first; don't reach for it
to work around a migration problem.
