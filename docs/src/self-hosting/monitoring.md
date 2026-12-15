# Monitoring

Logs, a health check for uptime monitors, and optional Prometheus metrics.

## Logs

Logs go to stdout as JSON lines (pino):

```bash
docker compose logs -f app
```

Rotation and retention are Docker's. Without them, logs grow until the disk is
full, so limit them in `/etc/docker/daemon.json` (then restart Docker and
recreate the containers):

```json
{ "log-driver": "local", "log-opts": { "max-size": "20m", "max-file": "5" } }
```

- Each line of a request carries its `requestId`, also sent back as the
  `X-Request-Id` header. A well-formed one is adopted from a proxy
  `TRUST_PROXY` trusts, never from a client directly. Once someone is signed
  in, lines also carry their `userId`.
- The app logs its version at startup. Successful health checks
  (`/api/v1/health`) are not logged.
- `LOG_LEVEL` overrides the default level (`info`). The strictest is `error`,
  so errors are always logged; with
  [error tracking](./optional-features#error-tracking) they also reach Sentry.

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
through your reverse proxy. Set `METRICS_TOKEN` (16+ characters) to require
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
