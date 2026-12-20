import { auth } from '#core/auth/auth.middleware';
import { guard } from '#core/guard';
import { controller } from '#core/router/bindController';
import { ModuleRouter } from '#core/router/ModuleRouter';
import { resolve } from '#core/ioc/container';
import { FeaturePauseController } from './feature-pause.controller.js';

export class FeaturePauseRouter extends ModuleRouter {
  protected registerBindings() {
    // No model binding: `:feature` is a fixed list, not an entity to resolve.
  }

  protected defineRoutes() {
    const featurePauseController = resolve(FeaturePauseController);

    this.router.get('/', controller(featurePauseController, 'index'));
  }
}

export class FeaturePauseAdminRouter extends ModuleRouter {
  protected registerBindings() {
    // No model binding: `:feature` is a fixed list, not an entity to resolve.
  }

  protected defineRoutes() {
    const featurePauseController = resolve(FeaturePauseController);

    this.router.get(
      '/',
      auth(),
      guard(),
      controller(featurePauseController, 'adminIndex'),
    );
    this.router.put(
      '/:feature',
      auth(),
      guard(),
      controller(featurePauseController, 'pause'),
    );
    this.router.delete(
      '/:feature',
      auth(),
      guard(),
      controller(featurePauseController, 'resume'),
    );
  }
}
