# Self-hosting

Inscriva ships as one Docker image, `ghcr.io/marvin-wtt/inscriva`, that serves
both the API and the web app. It needs a MySQL ≥ 8.0.1 or MariaDB ≥ 10.6
database, an SMTP server (or Mailjet) for email, and a reverse proxy that
terminates TLS. Redis is optional.

Tags: `X.Y.Z` and `X.Y` for releases, `latest` for the newest release, `edge`
for the current `main` branch (not for production).

## Quick start

1. Copy [`compose.example.yaml`](../compose.example.yaml) to `compose.yaml` and
   [`backend/.env.example`](../backend/.env.example) to `.env` next to it.
2. Generate the secrets and append them to `.env`:

   ```bash
   docker run --rm ghcr.io/marvin-wtt/inscriva node scripts/generate-secrets.mjs >> .env
   ```

3. Fill in `.env`: at least `APP_URL` (the public URL, e.g.
   `https://events.example.org`), `DATABASE_URL`, `DB_PASSWORD` (used by the
   compose file's database), `EMAIL_FROM`, `EMAIL_ADMIN` and the `SMTP_*`
   settings. Comment out `APP_PORT`, `TMP_DIR` and `UPLOAD_DIR`: the compose
   file sets them.
4. Start it: `docker compose up -d`. The `migrate` service applies the database
   migrations, then the app starts.
5. Create the first administrator (below).

## Settings

Every setting is an environment variable on the app container; `.env.example`
documents each one. The app checks them at startup and exits naming any that
are missing or invalid. An empty value counts as unset.

The frontend has no settings of its own. What it needs (`APP_NAME`,
`SURVEYJS_LICENSE_KEY`) is read from the backend at runtime, so the published
image works for every deployment without a rebuild.

## First administrator

Until an administrator exists, the app logs a banner at startup:

```
SETUP REQUIRED - this instance has no administrator yet.
Create one at: https://events.example.org/setup?token=…
Setup token:   …
```

Open the link (or `/setup` and paste the token) and create the account. The
token exists only in the memory of the process that logged it. It changes on
every restart and stops working once setup is done. With several instances each
logs its own token, so set up the instance while running a single one.

## Reverse proxy

Run the app behind a proxy that terminates TLS and forwards to port 3000 with
the `X-Forwarded-For` and `X-Forwarded-Proto` headers.

The app takes client IPs (for rate limiting and the audit log) from
`X-Forwarded-For` only when the request comes from a trusted proxy.
`TRUST_PROXY` defaults to proxies on loopback and private networks, which covers
Docker networks and a proxy on the same host. If your proxy reaches the app from
a public address, set `TRUST_PROXY` to that address. Don't set it to `true`
unless every request passes through a proxy you control: clients could then
fake their address.

Live updates use server-sent events. The app already sends
`X-Accel-Buffering: no` for nginx; other proxies must not buffer responses on
`/api/v1/events/*/stream`.

## Form editor license

The form editor is [SurveyJS Creator](https://surveyjs.io/survey-creator), which
needs a SurveyJS developer license. Without `SURVEYJS_LICENSE_KEY` the editor
works but shows an alert banner. The key is visible to visitors, so generate
one restricted to your domain:
[Remove the alert banner](https://surveyjs.io/remove-alert-banner).

## Storage

Uploads go to the `/data` volume by default, or to S3-compatible storage with
`STORAGE_LOCATION=s3` and the `S3_*` settings. `npm run storage:transfer`
moves existing files between the two.

`STORAGE_ENCRYPTION_KEYS` encrypts files at rest. **Without the key, encrypted
files cannot be read. Losing it loses them.** Back it up separately from the
data. To rotate, prepend a new key (the first one encrypts new files) and keep
the old ones listed.

## Running several instances

One instance is enough for most deployments. To run more, behind one load
balancer, check every item:

- [ ] **Redis** is configured (`REDIS_HOST` and, as needed, `REDIS_PORT`,
      `REDIS_PASSWORD`, `REDIS_DB`). Rate limits then count across all
      instances; otherwise each instance would allow the full limit.
- [ ] **Live updates** go through Redis: `REALTIME_DRIVER=redis`, or
      `QUEUE_DRIVER=redis`, which implies it. Otherwise a change reaches only
      the clients connected to the instance that made it.
- [ ] **The queue** is `database` or `redis`, never `memory`.
- [ ] **Files** are shared. Replicas on one host share the `/data` volume.
      Instances on several hosts need `STORAGE_LOCATION=s3` with the `S3_*`
      settings; `npm run storage:transfer` moves existing files.
- [ ] **Every instance has the same settings**, above all `JWT_SECRET`,
      `CSRF_SECRET`, `TOTP_RECOVERY_CODE_SECRET`, `STORAGE_ENCRYPTION_KEYS`
      and `APP_URL`. Mismatched secrets sign users out at random and leave
      files unreadable.
- [ ] **Migrations run once** per deploy, before the instances start (the
      compose files' `migrate` service), not in every instance.
- [ ] **The first administrator** is created before scaling up, or through the
      instance whose token you use: each instance logs its own (see
      [First administrator](#first-administrator)).

Needs nothing: scheduled jobs (each run is claimed in the database by exactly
one instance), sessions (no sticky sessions required) and live-update streams,
which reconnect to any instance.

## Logs

Logs go to stdout as JSON lines (pino): `docker compose logs app`. Rotation and
retention are Docker's: configure the `local` log driver, or `json-file` with
`max-size`/`max-file`. Each line of a request carries its `requestId` (also sent
back as the `X-Request-Id` header; a well-formed one is adopted from a proxy
`TRUST_PROXY` trusts, never from a client directly) and, once signed in, the
`userId`. The app logs its version at startup. Successful health checks (`/api/v1/health`) are not logged. `LOG_LEVEL`
overrides the default level (`info`); the strictest is `error`, so errors
always reach the error trackers. Errors reach Sentry when
`ERROR_TRACKING_DRIVERS=sentry` and `SENTRY_DSN` are set.

## Health check

`GET /api/v1/health` answers `200` when the app can serve and `503` when the
database or a queue store can't be reached within three seconds. The image's
`HEALTHCHECK` and uptime monitors use it. It is public, so it says only that:

```json
{ "status": "ok", "checks": { "database": "ok", "queues": "ok" } }
```

Which queue failed, job counts and memory are in the metrics below.

## Metrics

Off by default. `METRICS_ENABLED=true` serves Prometheus metrics at
`/metrics` on a port of its own, `METRICS_PORT` (default `9464`), never on the
app's port. It listens on `127.0.0.1` (`METRICS_HOST`), reachable from the
same host only. To scrape it from inside the Docker network (`app:9464`), set
`METRICS_HOST=0.0.0.0`, and don't publish the port with `ports:` or route it
through your reverse proxy. Set
`METRICS_TOKEN` (16+ characters) to require
`Authorization: Bearer <token>`, which Prometheus sends with
`authorization: { credentials: <token> }` in its scrape config.

Besides the standard Node.js process metrics (`process_*`, `nodejs_*`):

| Metric                                    | Type      | Labels                                                                                                    |
| ----------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------- |
| `inscriva_build_info`                     | gauge     | `version`; always `1`                                                                                     |
| `http_server_request_duration_seconds`    | histogram | `http_request_method`, `http_route`, `http_response_status_code`                                          |
| `http_server_active_requests`             | gauge     | —                                                                                                         |
| `inscriva_health_checks_total`            | counter   | `outcome`: `passed`, `failed`                                                                             |
| `db_client_operation_duration_seconds`    | histogram | `db_operation_name`: `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `COMMIT`, `ROLLBACK`, `other`                |
| `inscriva_registrations_created_total`    | counter   | `status`: `accepted`, `pending`, `waitlisted`                                                             |
| `inscriva_queue_jobs`                     | gauge     | `queue`, `queue_driver`: `database`, `redis`, `memory`; `state`: `pending`, `delayed`, `active`, `failed` |
| `inscriva_queue_collection_errors_total`  | counter   | `queue`                                                                                                   |
| `inscriva_queue_job_attempts_total`       | counter   | `queue`, `outcome`: `completed`, `retried`, `failed`                                                      |
| `inscriva_queue_job_wait_time_seconds`    | histogram | `queue`                                                                                                   |
| `inscriva_queue_job_duration_seconds`     | histogram | `queue`                                                                                                   |
| `inscriva_mail_sent_total`                | counter   | `type`, `outcome`: `sent`, `partial`, `failed`                                                            |
| `inscriva_mail_recipients_rejected_total` | counter   | `type`                                                                                                    |
| `inscriva_scheduler_runs_total`           | counter   | `job`, `outcome`: `completed`, `failed`, `overlapped`                                                     |
| `inscriva_realtime_subscribers`           | gauge     | —                                                                                                         |
| `inscriva_realtime_events_total`          | counter   | `outcome`: `published`, `failed`                                                                          |

`queue`, `type` and `job` are names fixed in the code (`mail`, a mail type,
a scheduled job), never anything a user enters. No label carries an id, an
email address or other personal data.

**HTTP.** `http_route` is the declared route pattern
(`/api/v1/events/:eventId`), never the URL. A request turned away before it
reached a route (not signed in, rate limited, CSRF) is counted against the
part of the API it was meant for, such as `/api/v1/events/:eventId/rooms/*`,
or `/api/v1/*` when the API itself turned it away. API paths nothing serves
share `unmatched`. Outside the API, a page the server renders itself (a link
preview) carries its own pattern, such as `/events/:eventId`; the web app
shell and its assets share `web`, including a page that fell through to the
shell. Select the API with `http_route=~"/api/.+"`, as the alerts below do.
`http_request_method` is the standard methods or `_OTHER`. A client that
disconnects before any response is recorded with status `499`; one that
cancels a response already under way (a download) keeps its status.
Buckets reach 120 seconds, for uploads and exports. Health checks and
live-update streams are left out.

**Health checks** are counted by `inscriva_health_checks_total` instead, for
diagnosis: its rate is however often your monitor polls, so alert on the
monitor, not on this.

**Database.** One observation per SQL statement the app sends, raw queries
included, timed as the app sees it (network included). A single Prisma call
can be several statements: a create is `INSERT`, a read-back `SELECT` and
`COMMIT`, as Prisma wraps writes in a transaction. `BEGIN` is not recorded;
`ROLLBACK` counts aborted transactions. Time a transaction sits open between
statements is in none of them.

**Queues.** `inscriva_queue_job_wait_time_seconds` runs from when a job became
due (enqueued, or its delay or retry backoff over) to when an attempt started;
a delay is not waiting. With the Redis driver it covers first attempts only:
BullMQ keeps no due time for a retry. The rate-limited `mail` queue waits by
design during bulk sends. A queue whose job counts can't be read within three
seconds has no `inscriva_queue_jobs` series in that scrape, rather than a
stale or zero count, and `inscriva_queue_collection_errors_total` goes up.

**Mail.** A `partial` send reached some recipients while the server refused
others; `inscriva_mail_recipients_rejected_total` counts those refused. Bounces
that arrive later are in neither.

Starting points for alerts:

```yaml
# More than 1% of API requests fail
- alert: InscrivaErrorRate
  expr: |
    sum(rate(http_server_request_duration_seconds_count{http_route=~"/api/.+",http_response_status_code=~"5.."}[5m]))
      / sum(rate(http_server_request_duration_seconds_count{http_route=~"/api/.+"}[5m])) > 0.01
  for: 5m
# 95% of API requests should finish within 2 seconds
- alert: InscrivaSlowRequests
  expr: |
    histogram_quantile(0.95, sum by (le) (rate(http_server_request_duration_seconds_bucket{http_route=~"/api/.+"}[5m]))) > 2
  for: 10m
- alert: InscrivaMailFailing
  expr: sum(increase(inscriva_mail_sent_total{outcome="failed"}[15m])) > 0
- alert: InscrivaFailedJobsGrowing
  expr: |
    max by (queue) (delta(inscriva_queue_jobs{state="failed",queue_driver!="memory"}[30m])) > 0
      or sum by (queue) (delta(inscriva_queue_jobs{state="failed",queue_driver="memory"}[30m])) > 0
- alert: InscrivaQueueUnreadable
  expr: sum by (queue) (increase(inscriva_queue_collection_errors_total[10m])) > 0
```

With several instances, scrape each one directly (Prometheus' Docker service
discovery, or one target per replica), not through the load balancer. Every
value is per instance, so `sum` across instances is right, except
`inscriva_queue_jobs` for a shared `queue_driver` (`database`, `redis`): it is
read from the shared store, so every instance reports the same totals. Count
those once:

```promql
max by (queue, state) (inscriva_queue_jobs{queue_driver!="memory"})
  or sum by (queue, state) (inscriva_queue_jobs{queue_driver="memory"})
```

`sum by (version) (inscriva_build_info)` shows how many instances run each
version, during a rolling deploy for example.

## Backups

Back up all three. The database and files alone are not enough:

- the database (e.g. `mariadb-dump` from the `db` service);
- the uploaded files: the `storage` volume, or your S3 bucket;
- your `.env`, above all `STORAGE_ENCRYPTION_KEYS` and the secrets.

## Upgrading

Read the release notes, then pull and restart:

```bash
docker compose pull && docker compose up -d
```

`migrate` applies new schema and data migrations before the app starts.
Migrations only move forward. To go back to an older version, restore the
database backup taken before the upgrade. Pin `TAG` (e.g. `TAG=1.5`) in `.env`
to control when you upgrade.
