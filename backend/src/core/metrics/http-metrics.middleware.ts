import type { NextFunction, Request, Response } from 'express';
import { metrics } from '#core/metrics/metrics.registry';

// Names follow OpenTelemetry's HTTP server conventions, so generic HTTP
// dashboards work as they are. Label names are the attributes as its
// Prometheus exporter writes them. The buckets are its defaults plus a tail
// up to two minutes, for uploads, exports and bulk mail.
const requestDuration = metrics.histogram<
  'http_request_method' | 'http_route' | 'http_response_status_code'
>({
  name: 'http.server.request.duration',
  description:
    'Duration of HTTP requests, by method, route pattern and status. Its ' +
    'count is the request count; 5xx statuses are the error rate.',
  unit: 's',
  labels: ['http_request_method', 'http_route', 'http_response_status_code'],
  buckets: [
    0.005, 0.01, 0.025, 0.05, 0.075, 0.1, 0.25, 0.5, 0.75, 1, 2.5, 5, 7.5, 10,
    30, 60, 120,
  ],
});

const activeRequests = metrics.upDownCounter({
  name: 'http.server.active_requests',
  description: 'HTTP requests being handled right now.',
  unit: '{request}',
});

const KNOWN_METHODS = new Set([
  'GET',
  'HEAD',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'OPTIONS',
]);

// Polled by the image's HEALTHCHECK and uptime monitors; it would inflate the
// request rate without saying anything about users. Its outcomes are counted
// by `inscriva.health.checks` instead.
const EXCLUDED_PATHS = new Set(['/api/v1/health']);

// nginx's code for a client that went away before the response was sent.
const CLIENT_CLOSED = 499;

interface RequestMetricsState {
  start: bigint;
  done: boolean;
}

const STATE = Symbol('httpMetrics');
type MetricsResponse = Response & { [STATE]?: RequestMetricsState };

interface RouteStamp {
  pattern: string;
  /** `route` when a route took the request, `mount` when only a router did. */
  kind: 'route' | 'mount';
}

/**
 * Called by `createRouter()`/`mountRouter()` with declared patterns only, as a
 * request enters a mounted router and then the route that takes it. The last
 * one entered wins.
 */
export function stampRoute(
  res: Response,
  pattern: string,
  kind: RouteStamp['kind'],
): void {
  res.locals.metricsRoute = { pattern, kind } satisfies RouteStamp;
}

/**
 * Takes a response out of the request metrics: for long-lived responses
 * (live-update streams) whose duration says nothing about performance and
 * which would otherwise count as active for as long as they stay open.
 */
export function excludeFromRequestMetrics(res: Response): void {
  const state = (res as MetricsResponse)[STATE];
  if (state && !state.done) {
    state.done = true;
    activeRequests.add(-1);
  }
}

// The full path as requested: `req.path` loses each router's mount while a
// response is written inside it. Express matches paths case-insensitively and
// ignores a trailing slash, so these checks do too.
const normalizedPath = (req: Request) =>
  (req.originalUrl.split('?')[0] ?? '').toLowerCase().replace(/(.)\/+$/, '$1');

function routeLabel(req: Request, res: Response, status: number): string {
  const stamp = res.locals.metricsRoute as RouteStamp | undefined;
  if (stamp?.kind === 'route') {
    return stamp.pattern;
  }
  // A router took the request but none of its routes did: rejected by the
  // router's own middleware (auth, CSRF, rate limits), or not found.
  if (stamp && status !== 404) {
    return stamp.pattern;
  }

  // Never the raw path: scanners would turn every probe into a series. The
  // SPA shell, its assets and link-preview pages share one series too.
  return normalizedPath(req).startsWith('/api/') ? 'unmatched' : 'web';
}

export default (req: Request, res: Response, next: NextFunction) => {
  if (!metrics.enabled || EXCLUDED_PATHS.has(normalizedPath(req))) {
    next();
    return;
  }

  const state: RequestMetricsState = {
    start: process.hrtime.bigint(),
    done: false,
  };
  (res as MetricsResponse)[STATE] = state;
  activeRequests.add(1);

  const record = (status: number) => {
    if (state.done) {
      return;
    }
    state.done = true;
    activeRequests.add(-1);

    const seconds = Number(process.hrtime.bigint() - state.start) / 1e9;
    requestDuration.record(seconds, {
      http_request_method: KNOWN_METHODS.has(req.method)
        ? req.method
        : '_OTHER',
      http_route: routeLabel(req, res, status),
      http_response_status_code: status.toString(),
    });
  };

  res.once('finish', () => {
    record(res.statusCode);
  });
  // Without a finish first, the client went away. Once the headers are out it
  // still got the server's answer, only not all of it (a cancelled download).
  res.once('close', () => {
    record(res.headersSent ? res.statusCode : CLIENT_CLOSED);
  });

  next();
};
