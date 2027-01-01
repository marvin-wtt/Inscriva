# Moving from MySQL / MariaDB to PostgreSQL

Inscriva 2.0 and later run on PostgreSQL only. An existing install moves its data
over once, with `npm run db:import-mysql` (`backend/database/scripts/import-mysql.ts`).
Uploaded files and Redis are not touched: only the database changes.

**Import with release 2.0.0**, the first one on PostgreSQL, and upgrade to a
later release afterwards. The importer needs both databases to have the same
tables and columns, which later releases may change.

## What the import does

It copies every row from the MySQL / MariaDB database in `MYSQL_URL` into the
PostgreSQL database in `DATABASE_URL`:

- **Checks first.** The source must be at the **last 1.x release** with every schema and data
  migration applied, and have exactly the target's tables and columns. The
  target must be migrated and empty, apart from the rows a running app writes
  by itself (scheduler runs, mail rate limit), which are replaced. Anything else stops it before a row moves.
- **One transaction.** Foreign keys are dropped, all tables are copied, and the
  keys are re-added, which checks every row. Any failure rolls everything back
  and leaves the target empty.
- **Same values.** Dates are read as the stored UTC strings and JSON as its text,
  the way the old MariaDB adapter read them. `TINYINT(1)` becomes `boolean`, and
  the `tokens` id sequence continues after the highest imported id. Each table's
  row count is compared with the source. Only NUL characters are left out, which
  PostgreSQL can't store.
- **Emails lowercased.** MySQL compared addresses ignoring case; PostgreSQL
  doesn't, and the app now stores them lowercased. Users, invitations and
  newsletter subscribers are lowercased on import. The old unique indexes
  already ignored case, so this can't create duplicates. Registration answers
  keep the address as typed.
- **Country codes lowercased.** For the same reason, so that older events and
  templates stored with `DE` still match `de`.
- **Read-only on the source.** It reads one consistent snapshot and writes
  nothing, so the MySQL database stays as the way back.

`--dry-run` does all of the above and then rolls back, leaving the target empty.

## Steps (Docker Compose)

For an install from the [installation guide](./installation), whose `db` service
is MariaDB. The new Compose file puts PostgreSQL in its place, on a volume of its
own; the old volume `inscriva_db` stays as it is.

1. **Be on the last 1.x release**: set `TAG=1.13`, then
   `docker compose pull && docker compose up -d`.
2. **Stop the app and back up**: `docker compose stop app`, then dump the
   database:

   ```bash
   docker compose exec -T db sh -c \
     'mariadb-dump --single-transaction -u inscriva -p"$MARIADB_PASSWORD" inscriva' \
     | gzip > inscriva-mariadb.sql.gz
   ```

3. **Switch the Compose file**:

   ```bash
   docker compose down
   mv compose.yaml compose.mariadb.yaml
   curl -fsSL -o compose.yaml \
     https://raw.githubusercontent.com/marvin-wtt/Inscriva/v2.0.0/compose.example.yaml
   ```

   In `.env`, set `TAG=2.0.0` and
   `DATABASE_URL=postgresql://inscriva:<DB_PASSWORD>@db:5432/inscriva`.

4. **Create the empty schema**, and start MariaDB next to it, in the version
   `compose.mariadb.yaml` names:

   ```bash
   docker compose run --rm migrate
   docker run -d --name inscriva-mariadb --network inscriva_default \
     -v inscriva_db:/var/lib/mysql mariadb:10.11
   ```

5. **Dry run**, then **import** with the same command without `-- --dry-run`:

   ```bash
   docker compose run --rm \
     -e MYSQL_URL='mysql://inscriva:<DB_PASSWORD>@inscriva-mariadb:3306/inscriva' \
     migrate npm run db:import-mysql -- --dry-run
   ```

6. **Start**: `docker compose up -d`. Sign in, and check a few events,
   registrations and finances. Then run `docker rm -f inscriva-mariadb`, set
   `TAG=2.0`, and change your [backup](./backups) job to PostgreSQL.

**Going back:** run `docker compose down`, restore `compose.mariadb.yaml` and the
old `TAG` and `DATABASE_URL`, and start again. Anything written on PostgreSQL
since is lost. Delete the volume `inscriva_db` only once the new database has
run for a while.

## Steps (Coolify)

Production runs `compose.yaml` as a Coolify Docker Compose resource, with
MySQL / MariaDB, PostgreSQL and Redis as separate Coolify databases. The env
variables below live in the resource's **Environment Variables** tab, and
`TAG=latest`.

Deploys are automatic: merging the release PR tags the release, and
`build-image.yml` builds the image and triggers Coolify. So steps 2–5 happen
**before** merging the first PostgreSQL release; Coolify applies the new
variables on that deploy. `MAINTENANCE_MODE=true` keeps the release closed, and
its scheduled jobs off, until the import is done. Every API request except the health check is
answered with 503, so nobody can run the first-admin setup on the empty
database.

1. **Be on the last 1.x release**, with its `migrate` service finished. The
   importer refuses a database with other migrations.
2. **Stop** the resource (maintenance window), so nothing writes after the
   snapshot. Queued jobs are copied and resume on PostgreSQL.
3. **Back up** the MySQL database: its **Backups** tab → **Backup Now**, and
   check the backup is listed.
4. **Create the PostgreSQL database**: **+ New** → **PostgreSQL** (18) on the
   same server and destination, then start it. Copy its **Postgres URL
   (internal)**, and the MySQL database's internal URL for the import.
5. **Switch the configuration**: set `DATABASE_URL` to the PostgreSQL URL,
   `MAINTENANCE_MODE=true` and `TAG=2.0.0`. Don't deploy.
6. **Merge the release PR.** Once the `deploy` job of `build-image.yml` has
   passed, check in Coolify that `migrate` created the empty schema and `app`
   answers 503.
7. **Stop** the resource again while importing: the app's job queue keeps
   polling the database and can deadlock the import (which then just rolls
   back).
8. **Dry run**, then **import**, from the server's shell (Coolify **Terminal**
   on the server, or SSH). The one-off container joins the destination network
   (`coolify` by default), so both internal URLs resolve.
   Options in the MySQL URL, such as `?ssl=true`, are passed to the connector.

   ```bash
   docker run --rm --network coolify \
     -e DATABASE_URL='<postgres internal URL>' \
     -e MYSQL_URL='<mysql internal URL>' \
     ghcr.io/marvin-wtt/inscriva:2.0.0 npm run db:import-mysql -- --dry-run
   ```

   Run it again without `-- --dry-run` to import.

9. **Leave maintenance**: set `MAINTENANCE_MODE=false` and `TAG=latest`, **Deploy**, sign in, and
   check a few events, registrations and finances. Then set up scheduled
   backups for the PostgreSQL database.

**Going back:** set `DATABASE_URL` to the MySQL URL and `TAG` to your last 1.x
release, then redeploy. The source was never written to; anything written on PostgreSQL
since is lost. Set `TAG=latest` again once fixed, or later releases won't
deploy. Keep the MySQL database until the new one has run for a while.
