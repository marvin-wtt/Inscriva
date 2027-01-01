# Upgrading

Releases are listed with their notes on
[GitHub](https://github.com/marvin-wtt/Inscriva/releases). Versions follow
`MAJOR.MINOR.PATCH`: patch releases only fix bugs, and a major release says in
its notes what to do before upgrading.

## Choosing when to upgrade

`TAG` in `.env` decides which image `docker compose pull` fetches:

| `TAG`    | Upgrades to                                          |
| -------- | ---------------------------------------------------- |
| `2.0`    | patch releases of 2.0 only. Change it to move to 2.1 |
| `2.0.2`  | nothing: stays on exactly this version               |
| `latest` | every release, including major ones. Not recommended |

## Upgrading

::: warning From 1.x to 2.0
2.0 runs on PostgreSQL instead of MySQL / MariaDB, so the steps below are not
enough. Follow [Moving to PostgreSQL](./postgres).
:::

1. Read the release notes of every version between yours and the new one.
2. [Back up](./backups) the database. Migrations only move forward, so the
   backup is the way back.
3. Change `TAG` if you are moving to a new minor or major version.
4. Pull and restart:

   ```bash
   docker compose pull && docker compose up -d
   ```

   `migrate` applies the new version's migrations, then the app starts.

5. Check `docker compose ps` and the [health check](./monitoring#health-check).
   The version is logged at startup and shown at the top of these docs.

The app is unavailable for the short time between the old container stopping
and the new one becoming healthy, usually under a minute.

## Going back

There are no down migrations. To return to an older version, restore the
database backup taken before the upgrade, set `TAG` back, and run
`docker compose up -d`.
