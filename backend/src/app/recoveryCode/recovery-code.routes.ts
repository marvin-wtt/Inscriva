import { auth, recentAuth } from '#core/auth/auth.middleware';
import { authLimiter } from '#core/rate-limit/limiters';
import { controller } from '#core/router/bindController';
import { ModuleRouter } from '#core/router/ModuleRouter';
import { resolve } from '#core/ioc/container';
import { RecoveryCodeController } from './recovery-code.controller.js';

export class RecoveryCodeRouter extends ModuleRouter {
  protected registerBindings() {
    // No model bindings
  }

  protected defineRoutes() {
    const recoveryCodeController = resolve(RecoveryCodeController);

    this.router.use(authLimiter);
    // Part of setting up a second factor
    this.router.use(auth({ secondFactor: 'optional' }));

    this.router.post(
      '/',
      recentAuth(),
      controller(recoveryCodeController, 'generate'),
    );
  }
}
