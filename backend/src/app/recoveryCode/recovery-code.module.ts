import type { AppModule, AppRouter, BindOptions } from '#core/base/AppModule';
import { RecoveryCodeService } from './recovery-code.service.js';
import { RecoveryCodeController } from './recovery-code.controller.js';
import { RecoveryCodeRouter } from './recovery-code.routes.js';

export class RecoveryCodeModule implements AppModule {
  bindContainers(options: BindOptions) {
    options.bind(RecoveryCodeService).toSelf().inSingletonScope();
    options.bind(RecoveryCodeController).toSelf().inSingletonScope();
  }

  registerApiRoutes(router: AppRouter): void {
    router.useRouter('/recovery-codes', new RecoveryCodeRouter());
  }
}
