import type { AppModule, AppRouter, BindOptions } from '#core/base/AppModule';
import { LegalService } from '#app/legal/legal.service';
import { LegalController } from '#app/legal/legal.controller';
import { LegalRouter } from '#app/legal/legal.routes';
import { LegalAgreementService } from '#app/legal/legal-agreement.service';
import { resolve } from '#core/ioc/container';
import type { JobScheduler } from '#core/scheduler/JobScheduler';

export class LegalModule implements AppModule {
  bindContainers(options: BindOptions): void {
    options.bind(LegalService).toSelf().inSingletonScope();
    options.bind(LegalAgreementService).toSelf().inSingletonScope();
    options.bind(LegalController).toSelf().inSingletonScope();
  }

  registerApiRoutes(router: AppRouter): void {
    router.useRouter('/legal', new LegalRouter());
  }

  registerJobs(scheduler: JobScheduler): void {
    scheduler.schedule('legal-agreement-retention', '45 6 * * *', async () => {
      await resolve(LegalAgreementService).purgeExpired();
    });
  }
}
