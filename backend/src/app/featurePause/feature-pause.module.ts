import type { AppModule, AppRouter, BindOptions } from '#core/base/AppModule';
import { FeaturePauseService } from './feature-pause.service.js';
import { FeaturePauseController } from './feature-pause.controller.js';
import {
  FeaturePauseAdminRouter,
  FeaturePauseRouter,
} from './feature-pause.routes.js';

// Instance-wide kill switches; see architecture/feature-pauses.md. Other
// modules gate their routes with `pausable()` from the middleware file.
export class FeaturePauseModule implements AppModule {
  bindContainers(options: BindOptions): void {
    options.bind(FeaturePauseService).toSelf().inSingletonScope();
    options.bind(FeaturePauseController).toSelf().inSingletonScope();
  }

  registerApiRoutes(router: AppRouter): void {
    router.useRouter('/paused-features', new FeaturePauseRouter());
    router.useRouter('/admin/paused-features', new FeaturePauseAdminRouter());
  }
}
