import { auth } from '#core/auth/auth.middleware';
import { guard } from '#core/guard';
import { ModuleRouter } from '#core/router/ModuleRouter';
import { controller } from '#core/router/bindController';
import { resolve } from '#core/ioc/container';
import { OrganizationController } from './organization.controller.js';
import { OrganizationService } from './organization.service.js';
import { organizationMember } from './organization.guard.js';
import { pausable } from '#app/featurePause/feature-pause.middleware';

export class OrganizationRouter extends ModuleRouter {
  protected registerBindings() {
    const organizationService = resolve(OrganizationService);
    this.bindModel('organization', (_req, id) =>
      organizationService.getOrganizationById(id),
    );
  }

  protected defineRoutes() {
    const organizationController = resolve(OrganizationController);

    this.router.use(auth());

    // Any authenticated user may found an organization. It starts as a draft,
    // is submitted once its privacy notice is published, and cannot publish
    // anything until a system administrator verifies it.
    this.router.post(
      '/',
      pausable('organizations'),
      controller(organizationController, 'store'),
    );

    this.router.get(
      '/:organizationId',
      guard(organizationMember('organization.view')),
      controller(organizationController, 'show'),
    );
    this.router.patch(
      '/:organizationId',
      guard(organizationMember('organization.edit')),
      controller(organizationController, 'update'),
    );
    this.router.delete(
      '/:organizationId',
      guard(organizationMember('organization.delete')),
      controller(organizationController, 'destroy'),
    );

    // The organization's events and newsletters. Its administrators hold
    // permissions on both that no other listing would surface — see the
    // controller.
    this.router.get(
      '/:organizationId/events',
      guard(organizationMember('organization.events.view')),
      controller(organizationController, 'events'),
    );
    this.router.get(
      '/:organizationId/newsletters',
      guard(organizationMember('organization.newsletters.view')),
      controller(organizationController, 'newsletters'),
    );

    // Accepting agreements binds the organization, so it takes an ADMIN.
    this.router.get(
      '/:organizationId/agreements',
      guard(organizationMember('organization.view')),
      controller(organizationController, 'pendingAgreements'),
    );
    this.router.post(
      '/:organizationId/agreements',
      guard(organizationMember('organization.edit')),
      controller(organizationController, 'acceptAgreements'),
    );

    // Resubmit after a rejection.
    this.router.post(
      '/:organizationId/verification',
      guard(organizationMember('organization.edit')),
      controller(organizationController, 'submitVerification'),
    );

    // The moderation decision — bare `guard()` is administrators only.
    this.router.patch(
      '/:organizationId/verification',
      guard(),
      controller(organizationController, 'review'),
    );
  }
}

/** The organizations the user is a member of. */
export class AssignedOrganizationRouter extends ModuleRouter {
  protected registerBindings() {
    // Lists only
  }

  protected defineRoutes() {
    const organizationController = resolve(OrganizationController);

    this.router.get(
      '/',
      auth(),
      controller(organizationController, 'assigned'),
    );
  }
}

/** Every organization: the moderation queue. */
export class AdminOrganizationRouter extends ModuleRouter {
  protected registerBindings() {
    // Lists only
  }

  protected defineRoutes() {
    const organizationController = resolve(OrganizationController);

    this.router.get(
      '/',
      auth(),
      guard(),
      controller(organizationController, 'all'),
    );
  }
}
