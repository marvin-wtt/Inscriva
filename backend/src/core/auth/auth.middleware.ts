import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';
import { type Request } from 'express';
import { catchMiddlewareAsync } from '#core/router/catchAsync';
import { RECENT_AUTH_REQUIRED } from '@inscriva/common/entities';
import {
  secondFactorError,
  secondFactorStatus,
  sessionHasSecondFactor,
  userHasSecondFactor,
} from '#core/auth/second-factor';

const RECENT_AUTH_WINDOW_MS = 10 * 60 * 1000;

export const authUserId = (req: Request): string | never => {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  if (!req.isAuthenticated() || req.user == undefined) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Please authenticate');
  }

  const user = req.user as { id: string };

  return user.id;
};

interface AuthOptions {
  /**
   * `optional` for what a user needs to set up or confirm a second factor:
   * the profile, account security and sessions.
   */
  secondFactor?: 'required' | 'optional';
}

export const auth = ({ secondFactor = 'required' }: AuthOptions = {}) => {
  return catchMiddlewareAsync((req: Request) => {
    if (req.isUnauthenticated()) {
      throw new ApiError(httpStatus.UNAUTHORIZED, 'Unauthenticated');
    }

    const status = secondFactorStatus(req);
    if (status !== 'ok' && secondFactor === 'required') {
      throw secondFactorError(status);
    }
  });
};

/**
 * Throws unless the session signed in or confirmed the user within the last
 * ten minutes, with their second factor if they have one.
 */
export const assertRecentAuth = (req: Request): void => {
  const authenticatedAt = req.authSession?.authenticatedAt.getTime() ?? 0;
  const recent = Date.now() - authenticatedAt <= RECENT_AUTH_WINDOW_MS;

  if (!recent || (userHasSecondFactor(req) && !sessionHasSecondFactor(req))) {
    throw new ApiError(httpStatus.FORBIDDEN, 'Please confirm it is you', {
      code: RECENT_AUTH_REQUIRED,
    });
  }
};

export const recentAuth = () => {
  return catchMiddlewareAsync((req: Request) => {
    assertRecentAuth(req);
  });
};

export const guest = () => {
  return catchMiddlewareAsync((req: Request) => {
    if (req.isAuthenticated()) {
      throw new ApiError(httpStatus.FORBIDDEN, 'Authenticated');
    }
  });
};
