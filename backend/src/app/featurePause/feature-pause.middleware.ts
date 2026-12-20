import httpStatus from 'http-status';
import {
  FEATURE_PAUSED,
  type PausableFeature,
} from '@inscriva/common/feature-pause';
import type { GuardFn } from '#core/guard';
import ApiError from '#core/router/ApiError';
import { catchMiddlewareAsync } from '#core/router/catchAsync';
import { resolve } from '#core/ioc/container';
import { FeaturePauseService } from './feature-pause.service.js';

async function assertNotPaused(feature: PausableFeature): Promise<void> {
  if (await resolve(FeaturePauseService).isPaused(feature)) {
    // 503, not 403: nobody lacks a permission, the feature is temporarily off.
    // Anticipated, so it stays out of the error log.
    throw new ApiError(
      httpStatus.SERVICE_UNAVAILABLE,
      'This feature is temporarily paused.',
      { code: FEATURE_PAUSED, fault: false },
    );
  }
}

/**
 * Refuses the route while an administrator has paused the feature. Put it
 * before validation and captcha, so a paused feature costs nothing.
 */
export function pausable(feature: PausableFeature) {
  return catchMiddlewareAsync(() => assertNotPaused(feature));
}

/**
 * The same check as a guard function, for routes where only some requesters
 * are paused: `or(managerPermission, featureNotPaused(feature))` lets the
 * manager through and refuses everyone else. Thrown, not returned, so the 503
 * reaches the client instead of becoming a 403.
 */
export function featureNotPaused(feature: PausableFeature): GuardFn {
  return async () => {
    await assertNotPaused(feature);
    return true;
  };
}
