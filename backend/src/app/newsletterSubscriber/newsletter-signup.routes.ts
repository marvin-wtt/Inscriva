import type { Request } from 'express';
import httpStatus from 'http-status';
import { ModuleRouter } from '#core/router/ModuleRouter';
import ApiError from '#core/router/ApiError';
import { catchMiddlewareAsync } from '#core/router/catchAsync';
import { controller } from '#core/router/bindController';
import { captcha } from '#core/captcha/captcha.middleware';
import { pausable } from '#app/featurePause/feature-pause.middleware';
import { createRateLimiter } from '#core/rate-limit/rate-limit';
import { resolve } from '#core/ioc/container';
import { newsletterPublicSignupOpen } from '#app/newsletter/newsletter.guard';
import { NewsletterSubscriberController } from './newsletter-subscriber.controller.js';

// Each accepted sign-up mails a stranger, so it is kept well below the
// general limit.
const signupLimiter = createRateLimiter('NewsletterSignup', {
  limit: 10,
});

/**
 * A newsletter whose page is off answers like one that does not exist, so the
 * public routes reveal nothing about newsletters that aren't advertised. Not
 * `guard()`: that answers anonymous visitors with 401.
 */
const signupOpen = catchMiddlewareAsync((req: Request) => {
  if (!newsletterPublicSignupOpen(req)) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Not found');
  }
});

export class NewsletterSignupRouter extends ModuleRouter {
  protected registerBindings() {
    // `newsletter` is bound by the newsletter router for every `:newsletterId`
  }

  protected defineRoutes() {
    const subscriberController = resolve(NewsletterSubscriberController);

    this.router.get(
      '/',
      signupOpen,
      controller(subscriberController, 'showSignup'),
    );
    this.router.post(
      '/',
      signupLimiter,
      signupOpen,
      pausable('newsletterSignups'),
      captcha('newsletter-signup'),
      controller(subscriberController, 'signup'),
    );
  }
}
