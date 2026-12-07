import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { metrics } from '#core/metrics/metrics.registry';
import { PrometheusMetricsBackend } from '#core/metrics/prometheus.backend';
import httpMetrics, {
  excludeFromRequestMetrics,
} from '#core/metrics/http-metrics.middleware';
import { createRouter, mountRouter } from '#core/router/router';
import { ModuleRouter } from '#core/router/ModuleRouter';

vi.mock('#core/logger', () => ({
  default: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

// Mounted the way modules mount theirs, under params of its own.
class BedRouter extends ModuleRouter {
  protected registerBindings(): void {}

  protected defineRoutes(): void {
    // Like a module's `router.use(auth())`: runs before any route.
    this.router.use((req, res, next) => {
      if (req.headers.authorization) {
        next();
        return;
      }
      res.status(401).end();
    });
    this.router.get('/', (_req, res) => {
      res.json([]);
    });
    this.router.delete('/:bedId', () => {
      throw new Error('boom');
    });
  }
}

let server: Server;
let base: string;

beforeEach(async () => {
  metrics.configure(new PrometheusMetricsBackend());

  const events = createRouter();
  events.get('/:eventId', (_req, res) => {
    res.json({});
  });
  events.post('/:eventId/fail', () => {
    throw new Error('boom');
  });
  events.get('/:eventId/stream', (_req, res) => {
    excludeFromRequestMetrics(res);
    res.end();
  });
  // Never answers, or answers only in part: the client gives up.
  events.get('/:eventId/hang', () => undefined);
  events.get('/:eventId/download', (_req, res) => {
    res.writeHead(200);
    res.write('part');
  });

  const api = createRouter();
  // Like the API router's rate limiter.
  api.use((req, res, next) => {
    if (req.headers['x-test-limit']) {
      res.status(429).end();
      return;
    }
    next();
  });
  api.get('/health', (_req, res) => {
    res.json({});
  });
  // Mounted twice, and ahead of `events`, which takes what it passes on.
  const files = createRouter();
  files.get('/:fileId', (_req, res) => {
    res.json({});
  });
  mountRouter(api, '/events/:eventId/files', files);
  mountRouter(api, '/files', files);
  mountRouter(api, '/events', events);
  api.useRouter('/events/:eventId/rooms/:roomId/beds', new BedRouter());
  // Reached only by requests every child router passed on.
  api.use((req, res, next) => {
    if (req.headers['x-test-late']) {
      res.status(403).end();
      return;
    }
    next();
  });

  // Like a link-preview route, mounted the way `#routes/web` mounts them.
  const web = createRouter();
  web.get('/events/:eventId', (req, res, next) => {
    if (req.params.eventId === 'unpublished') {
      next();
      return;
    }
    res.send('<html>preview</html>');
  });

  const app = express();
  app.use(httpMetrics);
  mountRouter(app, '/api/v1', api);
  app.use('/api', (_req, res) => {
    res.status(404).end();
  });
  app.use(web);
  app.use((_req, res) => {
    res.send('<html></html>');
  });
  // Written at app level, after Express has rewound req.baseUrl.
  app.use(
    (_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      res.status(500).end();
    },
  );

  server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => {
      resolve(s);
    });
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port.toString()}`;
});

afterEach(async () => {
  metrics.configure(undefined);
  await new Promise((resolve) => server.close(resolve));
});

async function count(labels: string): Promise<number> {
  const { body } = await metrics.exposition();
  const line = body
    .split('\n')
    .find((l) =>
      l.startsWith(`http_server_request_duration_seconds_count{${labels}}`),
    );
  return line ? Number(line.split(' ').at(-1)) : 0;
}

async function activeRequests(): Promise<number> {
  const { body } = await metrics.exposition();
  const line = body
    .split('\n')
    .find((l) => l.startsWith('http_server_active_requests '));
  return line ? Number(line.split(' ').at(-1)) : 0;
}

describe('http metrics', () => {
  it('labels requests with the full route pattern, never the raw path', async () => {
    await fetch(`${base}/api/v1/events/01J0000000000000000000000A`);
    await fetch(`${base}/api/v1/events/01J0000000000000000000000B`);

    expect(
      await count(
        'http_request_method="GET",http_route="/api/v1/events/:eventId",http_response_status_code="200"',
      ),
    ).toBe(2);
    const { body } = await metrics.exposition();
    expect(body).not.toContain('01J0000000000000000000000A');
  });

  it('labels nested routers by their mount patterns, never their ids', async () => {
    const authorized = { headers: { Authorization: 'Bearer x' } };
    await fetch(`${base}/api/v1/events/E1/rooms/R1/beds`, authorized);
    await fetch(`${base}/api/v1/events/E2/rooms/R2/beds/B2`, {
      ...authorized,
      method: 'DELETE',
    });

    expect(
      await count(
        'http_request_method="GET",http_route="/api/v1/events/:eventId/rooms/:roomId/beds",http_response_status_code="200"',
      ),
    ).toBe(1);
    expect(
      await count(
        'http_request_method="DELETE",http_route="/api/v1/events/:eventId/rooms/:roomId/beds/:bedId",http_response_status_code="500"',
      ),
    ).toBe(1);
    const { body } = await metrics.exposition();
    expect(body).not.toMatch(/E1|E2|R1|R2|B2/);
  });

  it('labels a router mounted twice by the mount each request came through', async () => {
    await fetch(`${base}/api/v1/events/E1/files/F1`);
    await fetch(`${base}/api/v1/files/F2`);

    expect(
      await count(
        'http_request_method="GET",http_route="/api/v1/events/:eventId/files/:fileId",http_response_status_code="200"',
      ),
    ).toBe(1);
    expect(
      await count(
        'http_request_method="GET",http_route="/api/v1/files/:fileId",http_response_status_code="200"',
      ),
    ).toBe(1);
  });

  it('drops the label of a router that passed a request on to a sibling', async () => {
    // Enters the files and events routers, neither of which has a route.
    await fetch(`${base}/api/v1/events/E1/files/F1/missing`, {
      headers: { 'X-Test-Late': '1' },
    });

    expect(
      await count(
        'http_request_method="GET",http_route="/api/v1/*",http_response_status_code="403"',
      ),
    ).toBe(1);
  });

  it('labels a page by its route, and the shell it falls through to as web', async () => {
    await fetch(`${base}/events/E1`);
    await fetch(`${base}/events/unpublished`);

    expect(
      await count(
        'http_request_method="GET",http_route="/events/:eventId",http_response_status_code="200"',
      ),
    ).toBe(1);
    expect(
      await count(
        'http_request_method="GET",http_route="web",http_response_status_code="200"',
      ),
    ).toBe(1);
  });

  it('records 499 only for a client that left before any response', async () => {
    const hang = new AbortController();
    const pending = fetch(`${base}/api/v1/events/E1/hang`, {
      signal: hang.signal,
    }).catch(() => undefined);
    await vi.waitFor(async () => {
      expect(await activeRequests()).toBe(1);
    });
    hang.abort();
    await pending;

    const download = new AbortController();
    await fetch(`${base}/api/v1/events/E1/download`, {
      signal: download.signal,
    });
    download.abort();

    await vi.waitFor(async () => {
      expect(
        await count(
          'http_request_method="GET",http_route="/api/v1/events/:eventId/hang",http_response_status_code="499"',
        ),
      ).toBe(1);
      expect(
        await count(
          'http_request_method="GET",http_route="/api/v1/events/:eventId/download",http_response_status_code="200"',
        ),
      ).toBe(1);
    });
  });

  it('keeps the route of a request that failed in an app-level handler', async () => {
    await fetch(`${base}/api/v1/events/abc/fail`, { method: 'POST' });

    expect(
      await count(
        'http_request_method="POST",http_route="/api/v1/events/:eventId/fail",http_response_status_code="500"',
      ),
    ).toBe(1);
  });

  it('groups unmatched API paths and everything outside the API', async () => {
    await fetch(`${base}/api/v1/wp-admin/setup.php`);
    await fetch(`${base}/assets/app.js`);

    expect(
      await count(
        'http_request_method="GET",http_route="unmatched",http_response_status_code="404"',
      ),
    ).toBe(1);
    expect(
      await count(
        'http_request_method="GET",http_route="web",http_response_status_code="200"',
      ),
    ).toBe(1);
  });

  it('leaves out the health check and excluded streams', async () => {
    await fetch(`${base}/api/v1/health`);
    await fetch(`${base}/api/v1/events/abc/stream`);

    const { body } = await metrics.exposition();
    expect(body).not.toContain('/health');
    expect(body).not.toContain('/stream');
    expect(body).toContain('http_server_active_requests 0');
  });

  it('counts requests rejected before any route against the part of the API they were for', async () => {
    await fetch(`${base}/api/v1/events/E1/rooms/R1/beds/B1`);
    await fetch(`${base}/api/v1/events/E1`, {
      headers: { 'X-Test-Limit': '1' },
    });

    expect(
      await count(
        'http_request_method="GET",http_route="/api/v1/events/:eventId/rooms/:roomId/beds/*",http_response_status_code="401"',
      ),
    ).toBe(1);
    expect(
      await count(
        'http_request_method="GET",http_route="/api/v1/*",http_response_status_code="429"',
      ),
    ).toBe(1);
  });

  it('matches paths the way Express does: any case, trailing slash', async () => {
    await fetch(`${base}/API/v1/events/E1`);
    await fetch(`${base}/api/v1/health/`);
    await fetch(`${base}/API/v1/nothing-here`);

    expect(
      await count(
        'http_request_method="GET",http_route="/api/v1/events/:eventId",http_response_status_code="200"',
      ),
    ).toBe(1);
    expect(
      await count(
        'http_request_method="GET",http_route="unmatched",http_response_status_code="404"',
      ),
    ).toBe(1);
    const { body } = await metrics.exposition();
    expect(body).not.toContain('health');
  });
});
