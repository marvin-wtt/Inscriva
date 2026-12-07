import express, {
  type Request,
  type RequestHandler,
  type Response,
  type Router,
  type RouterOptions,
} from 'express';
import { stampRoute } from '#core/metrics/http-metrics.middleware';
import ApiError from '#core/router/ApiError';
import httpStatus from 'http-status';
import type { AppRouter } from '#core/base/AppModule';
import { catchMiddlewareAsync } from '#core/router/catchAsync';
import logger from '#core/logger';

type Models = Request['models'];
export type ModelKey = keyof Models;

export type ModelHandler<T extends ModelKey> = (
  req: Request,
  value: string,
) => Models[T] | null | Promise<Models[T] | null>;

type HandlerMap = {
  [K in ModelKey]: ModelHandler<K>;
};

const handlers: Partial<HandlerMap> = {};
const routers: AppRouter[] = [];

export function isRegisteredModel(key: string): key is ModelKey {
  return Object.prototype.hasOwnProperty.call(handlers, key);
}

/**
 * Creates an express router with all registered models applied to it
 * @param options
 */
export function createRouter(
  options: RouterOptions = {
    mergeParams: true,
  },
): AppRouter {
  const router = express.Router(options) as AppRouter;
  labelRoutes(router);
  router.useRouter = (path, moduleRouter) => {
    moduleRouter.build();
    mountRouter(router, path, moduleRouter.router);
  };

  Object.entries(handlers).forEach(([model, handler]) => {
    applyBinding(router, model as ModelKey, handler);
  });

  routers.push(router);

  return router;
}

type Mountable = Pick<Router, 'use'>;

// The declared mount pattern of the router a request is in. Kept per request,
// not per router: one router mounted at two paths has two patterns.
const MOUNT = Symbol('mountPattern');
const PREVIOUS_STAMP = Symbol('previousRouteStamp');
type MountedResponse = Response & {
  [MOUNT]?: string;
  [PREVIOUS_STAMP]?: unknown;
};

const warnedUnmounted = new WeakSet<object>();

/**
 * Mounts `child` at `path` and records the pattern, so route labels can be
 * built from declared paths. Use it instead of `parent.use(path, child)` for
 * every router that serves API routes.
 *
 * Requests entering the child are labelled `<pattern>/*` until one of its
 * routes takes them: a request its own middleware rejects (auth, CSRF, rate
 * limits) is still counted against the part of the API it was meant for.
 */
export function mountRouter(
  parent: Mountable,
  path: string,
  child: Router,
): void {
  const enter: RequestHandler = (req, res, next) => {
    const mounted = res as MountedResponse;
    const outer = mounted[MOUNT];
    const outerStamp: unknown = res.locals.metricsRoute;
    const pattern = joinPaths(outer ?? '', path);

    mounted[MOUNT] = pattern;
    stampRoute(res, `${pattern}/*`, 'mount');
    child(req, res, (err?: unknown) => {
      mounted[MOUNT] = outer;
      // Passed on without an error: a sibling may still take the request.
      if (!err) {
        res.locals.metricsRoute = outerStamp;
      }
      next(err);
    });
  };
  parent.use(path, enter);
}

// A router of ours mounted with a bare `use(path, router)` leaves part of the
// real mount path out of its labels, and nothing else would say so.
function warnIfUnmounted(router: object, pattern: string, baseUrl: string) {
  if (warnedUnmounted.has(router) || segments(pattern) === segments(baseUrl)) {
    return;
  }
  warnedUnmounted.add(router);
  logger.warn(
    'A router was mounted without mountRouter()/useRouter(); its request ' +
      'metrics labels lack the mount path.',
  );
}

const segments = (path: string) => path.split('/').filter(Boolean).length;

function joinPaths(base: string, path: string): string {
  const joined = `${base}/${path}`.replace(/\/{2,}/g, '/');
  return joined.length > 1 ? joined.replace(/\/$/, '') : joined;
}

const ROUTE_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'all'] as const;

/**
 * Puts a first handler on every route that records its full pattern
 * (`/api/v1/events/:eventId/rooms/:roomId`) for the request metrics. The
 * pattern comes from the declared mount paths, never from the request, so no
 * id can end up in a label; and it is recorded as the route is entered, so an
 * error response written later by the app-level handler still carries it.
 *
 * A route that passes the request on (a link preview declining) gives its
 * label back, so whatever takes the request instead labels it.
 *
 * Routes declared another way (`router.route(path)`, a RegExp path) keep their
 * router's `<mount>/*` label.
 */
function labelRoutes(router: Router): void {
  for (const method of ROUTE_METHODS) {
    const register = router[method].bind(router) as (
      path: unknown,
      ...handlers: unknown[]
    ) => Router;

    router[method] = ((path: unknown, ...handlers: unknown[]) => {
      if (typeof path !== 'string') {
        return register(path, ...handlers);
      }

      const labelRoute: RequestHandler = (req, res, next) => {
        const mounted = res as MountedResponse;
        warnIfUnmounted(router, mounted[MOUNT] ?? '', req.baseUrl);
        mounted[PREVIOUS_STAMP] = res.locals.metricsRoute;
        stampRoute(res, joinPaths(mounted[MOUNT] ?? '', path), 'route');
        next();
      };
      // Reached only when the route's last handler calls next() without an
      // error; an error keeps the label, to count against this route.
      const unlabelRoute: RequestHandler = (_req, res, next) => {
        res.locals.metricsRoute = (res as MountedResponse)[PREVIOUS_STAMP];
        next();
      };
      return register(path, labelRoute, ...handlers, unlabelRoute);
    }) as Router[typeof method];
  }
}

/**
 * Registers a model binding for the current router and all future routers
 * @param name Name of the model
 * @param handler Function to resolve the model
 */
export function registerRouteModelBinding<T extends ModelKey>(
  name: T,
  handler: ModelHandler<T>,
) {
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-expect-error
  handlers[name] = handler;

  // Apply binding to all already registered routers
  for (const r of routers) {
    applyBinding(r, name, handler);
  }
}

/**
 * The body counterpart of {@link applyBinding}: resolves a model from a key in
 * the request body instead of a route param. Unlike a param binding it applies
 * per route rather than router-wide, since only some routes carry the key.
 *
 * Binding is deliberately separate from authorizing: `guard()` composes as
 * `or(admin, ...)` and short-circuits, so a lookup folded into a guard would be
 * skipped for administrators and leave the controller without its model. A
 * missing model is a 404 here rather than in `requireModels`, which only sees
 * route params.
 */
export function bindModelFromBody<T extends ModelKey>(
  model: T,
  key: string,
  handler: ModelHandler<T>,
): RequestHandler {
  return catchMiddlewareAsync(async (req) => {
    const value = (req.body as Record<string, unknown> | undefined)?.[key];

    if (typeof value !== 'string') {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        `Invalid request body value for ${key}.`,
      );
    }

    const result = await handler(req, value);
    if (result == null) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Model not found');
    }

    req.setModel(model, result);
  });
}

export function applyBinding<T extends ModelKey>(
  router: Router,
  model: T,
  handler: ModelHandler<T>,
) {
  router.param(`${model}Id`, async (req, _res, next, value) => {
    /* c8 ignore next */
    if (typeof value !== 'string') {
      next(
        new ApiError(
          httpStatus.BAD_REQUEST,
          `Invalid request param value for param ${model}.`,
        ),
      );
      return;
    }

    const result = await handler(req, value);
    if (result != null) {
      req.setModel(model, result);
    }
    next();
  });
}
