import type { AppModule, AppRouter, BindOptions } from '#core/base/AppModule';
import { resolve } from '#core/ioc/container';
import { RoommatePreferenceRouter } from './roommate-preference.routes.js';
import { RoommatePreferenceController } from './roommate-preference.controller.js';
import { RoommatePreferenceService } from './roommate-preference.service.js';

// Guarded by the room and bed permissions: wishes are only worth anything to
// whoever assigns the beds.
export class RoommatePreferenceModule implements AppModule {
  bindContainers(options: BindOptions) {
    options.bind(RoommatePreferenceService).toSelf().inSingletonScope();
    options.bind(RoommatePreferenceController).toSelf().inSingletonScope();
    options.bind(RoommatePreferenceRouter).toSelf().inSingletonScope();
  }

  registerApiRoutes(router: AppRouter): void {
    router.useRouter(
      '/events/:eventId/roommate-preferences',
      resolve(RoommatePreferenceRouter),
    );
  }
}
