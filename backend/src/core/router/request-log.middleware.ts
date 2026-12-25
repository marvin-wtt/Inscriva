import type { NextFunction, Request, Response } from 'express';
import type { Level } from 'pino';
import config from '#config/index';
import logger from '#core/logger';
import { anonymizeIp } from '#core/anonymizeIp';
import { loggablePath } from '#core/router/loggable-path';
import type { RequestContext } from '#core/context/requestContext';

// Polled by the image's HEALTHCHECK and by uptime monitors: a success here
// says little, a failure does.
const QUIET_PATHS = new Set(['/api/v1/health']);

const isApiPath = (path: string) => path.startsWith('/api/');

// API requests are logged at `info` and up. The SPA's assets and shell, and
// successful health checks, would drown them: those only show at `debug`,
// unless the server failed.
const levelFor = (path: string, status: number): Level => {
  if (status >= 500) {
    return 'error';
  }
  if (!isApiPath(path)) {
    return 'debug';
  }
  if (status >= 400) {
    return 'warn';
  }
  return QUIET_PATHS.has(path) ? 'debug' : 'info';
};

const errorMessage = (res: Response): string | undefined => {
  const value: unknown = res.locals.errorMessage;
  return typeof value === 'string' ? value : undefined;
};

/**
 * One structured line per request, written once the response has finished (or
 * the client went away). Fields follow pino-http's `req`/`res`/`responseTime`
 * so log tooling recognizes them.
 *
 * The path is logged without its query string and tokens (`loggablePath`), and
 * the client IP only anonymized and only in production.
 *
 * Runs outside the request's async chain, so the request context comes from
 * `res.locals` (set by the context middleware) rather than AsyncLocalStorage.
 */
export default (req: Request, res: Response, next: NextFunction) => {
  if (config.env === 'test') {
    next();
    return;
  }

  const start = process.hrtime.bigint();
  let logged = false;

  const log = () => {
    if (logged) {
      return;
    }
    logged = true;

    const path = loggablePath(req.originalUrl);
    // A response that never finished was cut off: by the client, a timeout,
    // or the shutdown dropping open connections. Once its headers are out
    // that is how streams (live updates, downloads) normally end; before,
    // the client got no answer at all.
    const aborted = !res.writableFinished;
    const unanswered = aborted && !res.headersSent;
    const level = unanswered ? 'warn' : levelFor(path, res.statusCode);
    if (!logger.isLevelEnabled(level)) {
      return;
    }

    const responseTime = Number(process.hrtime.bigint() - start) / 1e6;
    const context = res.locals.requestContext as RequestContext | undefined;
    const reason = errorMessage(res);
    const status = unanswered ? 'aborted' : res.statusCode.toString();

    logger[level](
      {
        req: {
          method: req.method,
          url: path,
          ...(config.env === 'production' && {
            remoteAddress: anonymizeIp(
              req.ip ?? req.socket.remoteAddress ?? '',
            ),
          }),
        },
        res: { statusCode: res.statusCode },
        responseTime: Math.round(responseTime),
        ...(aborted && { aborted }),
        ...(context && {
          requestId: context.requestId,
          ...(context.userId && { userId: context.userId }),
        }),
      },
      `${req.method} ${path} ${status} - ${responseTime.toFixed(0)} ms` +
        (reason ? ` - ${reason}` : ''),
    );
  };

  res.once('finish', log);
  res.once('close', log);

  next();
};
