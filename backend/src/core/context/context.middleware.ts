import type { NextFunction, Request, Response } from 'express';
import { CLIENT_ID_HEADER } from '@inscriva/common/realtime';
import {
  extendRequestContext,
  type RequestContext,
  runWithRequestContext,
} from '#core/context/requestContext';
import { ulid } from '#utils/ulid';

export const REQUEST_ID_HEADER = 'X-Request-Id';

// A proxy's id is adopted so its access log and ours correlate. Restricted to
// a token-like shape: the value lands in every log line and a response header.
const REQUEST_ID_PATTERN = /^[\w.:-]{1,128}$/;

type TrustFn = (address: string, hop: number) => boolean;

// The same rule that decides whether X-Forwarded-For is believed (`trust
// proxy`): a client talking to us directly cannot choose its request id.
const fromTrustedProxy = (req: Request): boolean => {
  const trust = req.app.get('trust proxy fn') as TrustFn | undefined;
  const address = req.socket.remoteAddress;
  return address !== undefined && trust?.(address, 0) === true;
};

const header = (req: Request, name: string): string | undefined => {
  const value = req.headers[name.toLowerCase()];
  return Array.isArray(value) ? value[0] : value;
};

const requestId = (req: Request): string => {
  const incoming = header(req, REQUEST_ID_HEADER);
  return incoming && REQUEST_ID_PATTERN.test(incoming) && fromTrustedProxy(req)
    ? incoming
    : ulid();
};

/**
 * Establishes the ambient request context (AsyncLocalStorage) for the rest of
 * the request's async chain, so request-scoped values (e.g. the originating
 * client id that `RealtimeService` stamps onto event origins, or the request
 * id the logger stamps onto every line) are available in deep layers without
 * threading them through every signature.
 *
 * The context is also kept on `res.locals`: the request log is written once
 * the response has finished, outside the request's async chain.
 */
export default (req: Request, res: Response, next: NextFunction) => {
  const context: RequestContext = {
    requestId: requestId(req),
    // Originating client id (X-Client-Id header) used for realtime echo suppression.
    clientId: header(req, CLIENT_ID_HEADER),
  };

  res.locals.requestContext = context;
  res.setHeader(REQUEST_ID_HEADER, context.requestId);

  runWithRequestContext(context, next);
};

// Must run after `passport.authenticate`, which populates `req.user`.
export const authenticatedUserContext = (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  const user: { id?: string } | undefined = req.user;
  extendRequestContext({ userId: user?.id });
  next();
};
