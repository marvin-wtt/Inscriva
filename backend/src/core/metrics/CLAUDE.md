# CLAUDE.md — metrics

`#core/metrics`: opt-in (`METRICS_ENABLED`), served by `MetricsModule` on its
own port, outside Express. Record through the `metrics` singleton
(`#core/metrics/metrics.registry`) — never import `prom-client` outside
`prometheus.backend.ts`, so the backend can become OpenTelemetry by swapping
that one file. Declare instruments at module level beside the code that records
them, with OpenTelemetry-style names (`inscriva.mail.sent`) and the unit apart
(`unit: 's'`); the backend derives the Prometheus name. Labels are a small fixed
set — never ids. Current values (queue depth) are `observableGauge`s read at
scrape time, not set by hand. Disabled, every instrument is a no-op.

Request metrics come from `#core/metrics/http-metrics.middleware` (OpenTelemetry
HTTP names). The `http_route` label is built from declared paths only, never
the request: `mountRouter()` (which `useRouter()` calls) carries the declared
mount pattern on each request entering the router, labelling it `<mount>/*`
(so one router may be mounted at several paths), and every
`get`/`post`/`put`/`patch`/`delete`/`all` route of a `createRouter()` router
gets a first handler that refines it to the route's own pattern (given back if
the route passes the request on, as a declining link preview does). Mount API
routers through those, never a bare `router.use(path, child)`: the labels would
lose the prefix (a warning is logged once). Health checks are left out and
counted by `inscriva.health.checks`. A long-lived response (an SSE
stream) calls `excludeFromRequestMetrics(res)` before writing its headers.
