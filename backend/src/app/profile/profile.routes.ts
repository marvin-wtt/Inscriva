import { auth, recentAuth } from '#core/auth/auth.middleware';
import { ProfileController } from '#app/profile/profile.controller';
import { controller } from '#core/router/bindController';
import { ModuleRouter } from '#core/router/ModuleRouter';
import { resolve } from '#core/ioc/container';

export class ProfileRouter extends ModuleRouter {
  protected registerBindings() {
    // No model bindings needed for profile routes
  }

  protected defineRoutes() {
    const profileController = resolve(ProfileController);

    // Read while confirming, to offer the user's second factors
    this.router.get(
      '/',
      auth({ secondFactor: 'confirm' }),
      controller(profileController, 'show'),
    );
    this.router.get(
      '/deletion-blockers',
      auth({ secondFactor: 'setup' }),
      controller(profileController, 'deletionBlockers'),
    );
    this.router.patch(
      '/',
      auth({ secondFactor: 'setup' }),
      controller(profileController, 'update'),
    );
    this.router.delete(
      '/',
      auth({ secondFactor: 'setup' }),
      recentAuth(),
      controller(profileController, 'destroy'),
    );
  }
}
