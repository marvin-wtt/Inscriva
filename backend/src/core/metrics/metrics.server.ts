import { createServer, type IncomingMessage, type Server } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import logger from '#core/logger';
import type { MetricsRegistry } from '#core/metrics/metrics.registry';

export interface MetricsServerOptions {
  port: number;
  host: string;
  token?: string;
}

function authorized(req: IncomingMessage, token: string | undefined): boolean {
  if (!token) {
    return true;
  }

  const expected = Buffer.from(`Bearer ${token}`);
  const given = Buffer.from(req.headers.authorization ?? '');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Serves `GET /metrics` on a port of its own, deliberately outside the Express
 * app: none of the public routes, middleware or reverse-proxy exposure apply,
 * and a scrape never shows up in the access log or the request metrics.
 */
export function startMetricsServer(
  registry: MetricsRegistry,
  options: MetricsServerOptions,
): Promise<Server> {
  const server = createServer((req, res) => {
    if (req.method !== 'GET' || req.url?.split('?')[0] !== '/metrics') {
      res.writeHead(404).end();
      return;
    }
    if (!authorized(req, options.token)) {
      res.writeHead(401, { 'WWW-Authenticate': 'Bearer' }).end();
      return;
    }

    registry
      .exposition()
      .then(({ contentType, body }) => {
        res.writeHead(200, { 'Content-Type': contentType }).end(body);
      })
      .catch((err: unknown) => {
        logger.error({ err }, 'Failed to collect metrics');
        res.writeHead(500).end();
      });
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(options.port, options.host, () => {
      server.off('error', reject);
      resolve(server);
    });
  });
}
