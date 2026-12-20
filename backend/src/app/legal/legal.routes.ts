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
    this.router.get('/:type/versions', controller(legalController, 'versions'));
    this.router.get(
      '/:type/versions/:version',
      controller(legalController, 'version'),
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
