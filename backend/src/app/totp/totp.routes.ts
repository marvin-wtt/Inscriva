import { auth, recentAuth } from '#core/auth/auth.middleware';
import { TotPController } from '#app/totp/totp.controller';
import { authLimiter } from '#core/rate-limit/limiters';
import { controller } from '#core/router/bindController';
import { ModuleRouter } from '#core/router/ModuleRouter';
import { resolve } from '#core/ioc/container';

export class TotpRouter extends ModuleRouter {
  protected registerBindings() {
    // No model bindings needed for TOTP routes
  }

  protected defineRoutes() {
    const totpController = resolve(TotPController);

    this.router.use(authLimiter);
    this.router.use(auth({ secondFactor: 'optional' }));

    this.router.post(
      '/setup',
      recentAuth(),
      controller(totpController, 'setup'),
    );
    this.router.post('/enable', controller(totpController, 'enable'));
    this.router.post(
      '/disable',
      recentAuth(),
      controller(totpController, 'disable'),
    );
    this.router.post(
      '/recovery-codes',
      recentAuth(),
      controller(totpController, 'generateRecoveryCodes'),
    );
  }
}
