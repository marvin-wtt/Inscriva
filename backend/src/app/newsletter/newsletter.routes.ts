import { auth } from '#core/auth/auth.middleware';
import { guard } from '#core/guard';
import { ModuleRouter } from '#core/router/ModuleRouter';
import { NewsletterController } from './newsletter.controller.js';
import { NewsletterService } from './newsletter.service.js';
import { controller } from '#core/router/bindController';
import { newsletterManager } from './newsletter.guard.js';
import { resolve } from '#core/ioc/container';
import { organizationFromBody } from '#app/organization/organization.middleware';
import { organizationMember } from '#app/organization/organization.guard';

export class NewsletterRouter extends ModuleRouter {
  protected registerBindings() {
    const newsletterService = resolve(NewsletterService);
    this.bindModel('newsletter', (_req, id) =>
      newsletterService.getNewsletterById(id),
    );
  }

  protected defineRoutes() {
    const newsletterController = resolve(NewsletterController);

    this.router.get(
      '/:newsletterId',
      auth(),
      guard(newsletterManager('newsletter.view')),
      controller(newsletterController, 'show'),
    );
    this.router.post(
      '/',
      auth(),
      organizationFromBody(),
      guard(organizationMember('organization.newsletters.create')),
      controller(newsletterController, 'store'),
    );
    this.router.patch(
      '/:newsletterId',
      auth(),
      guard(newsletterManager('newsletter.edit')),
      controller(newsletterController, 'update'),
    );
    // Reassigning ownership is a system-administrator action — bare `guard()`.
    this.router.patch(
      '/:newsletterId/organization',
      auth(),
      organizationFromBody(),
      guard(),
      controller(newsletterController, 'updateOrganization'),
    );
    this.router.delete(
      '/:newsletterId',
      auth(),
      guard(newsletterManager('newsletter.delete')),
      controller(newsletterController, 'destroy'),
    );
  }
}

/** The newsletters the user manages. */
export class AssignedNewsletterRouter extends ModuleRouter {
  protected registerBindings() {
    // Lists only
  }

  protected defineRoutes() {
    const newsletterController = resolve(NewsletterController);

    this.router.get('/', auth(), controller(newsletterController, 'assigned'));
  }
}

/** Every newsletter, for moderation. */
export class AdminNewsletterRouter extends ModuleRouter {
  protected registerBindings() {
    // Lists only
  }

  protected defineRoutes() {
    const newsletterController = resolve(NewsletterController);

    this.router.get(
      '/',
      auth(),
      guard(),
      controller(newsletterController, 'all'),
    );
  }
}
