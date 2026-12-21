import { auth } from '#core/auth/auth.middleware';
import { guard } from '#core/guard';
import { LegalController } from './legal.controller.js';
import { controller } from '#core/router/bindController';
import { ModuleRouter } from '#core/router/ModuleRouter';
import { resolve } from '#core/ioc/container';

export class LegalRouter extends ModuleRouter {
  protected registerBindings() {
    // No model binding: `:type` is a fixed enum, not an entity to resolve.
  }

  protected defineRoutes() {
    const legalController = resolve(LegalController);

    this.router.get('/', controller(legalController, 'index'));
    // Only the list is admin-only; a version is reachable by its unguessable
    // id, so old versions can be linked but not browsed.
    this.router.get(
      '/:type/versions',
      auth(),
      guard(),
      controller(legalController, 'versions'),
    );
    this.router.get(
      '/:type/versions/:id',
      controller(legalController, 'version'),
    );
    this.router.get(
      '/:type/versions/:id/pdf',
      controller(legalController, 'pdf'),
    );
    // Publishing appends a version — administrators only (bare `guard()`).
    this.router.post(
      '/:type',
      auth(),
      guard(),
      controller(legalController, 'publish'),
    );
  }
}
