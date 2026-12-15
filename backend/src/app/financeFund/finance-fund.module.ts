import type { AppModule, AppRouter, BindOptions } from '#core/base/AppModule';
import { resolve } from '#core/ioc/container';
import { FinanceFundService } from '#app/financeFund/finance-fund.service';
import { FinanceFundController } from '#app/financeFund/finance-fund.controller';
import { FinanceFundRouter } from '#app/financeFund/finance-fund.routes';

// Managing funds is `event.finances.configure`, granted by the finance module.
export class FinanceFundModule implements AppModule {
  bindContainers(options: BindOptions) {
    options.bind(FinanceFundService).toSelf().inSingletonScope();
    options.bind(FinanceFundController).toSelf().inSingletonScope();
    options.bind(FinanceFundRouter).toSelf().inSingletonScope();
  }

  registerApiRoutes(router: AppRouter): void {
    router.useRouter(
      '/events/:eventId/finance-funds',
      resolve(FinanceFundRouter),
    );
  }
}
