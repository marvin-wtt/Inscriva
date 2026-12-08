import type { AppModule, AppRouter, BindOptions } from '#core/base/AppModule';
import type { ScopedPermissions } from '@inscriva/common/permissions';
import { resolve } from '#core/ioc/container';
import { registerFileGuard } from '#app/file/file.guard';
import { FundTransferService } from '#app/fundTransfer/fund-transfer.service';
import { FundTransferController } from '#app/fundTransfer/fund-transfer.controller';
import { FundTransferRouter } from '#app/fundTransfer/fund-transfer.routes';
import { fundTransferFileGuard } from '#app/fundTransfer/fund-transfer.guard';

export class FundTransferModule implements AppModule {
  bindContainers(options: BindOptions) {
    options.bind(FundTransferService).toSelf().inSingletonScope();
    options.bind(FundTransferController).toSelf().inSingletonScope();
    options.bind(FundTransferRouter).toSelf().inSingletonScope();
  }

  registerApiRoutes(router: AppRouter): void {
    // Documents are attached and removed through the transfer itself.
    registerFileGuard('fundTransfer', { view: fundTransferFileGuard });

    router.useRouter(
      '/events/:eventId/fund-transfers',
      resolve(FundTransferRouter),
    );
  }

  // Like income, moving the event's money between funds is the treasurer's.
  registerPermissions(): ScopedPermissions {
    const grants = [
      'event.transfers.create',
      'event.transfers.edit',
      'event.transfers.delete',
    ] as const;

    return { event: { DIRECTOR: [...grants], TREASURER: [...grants] } };
  }
}
