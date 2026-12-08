import { inject, injectable } from 'inversify';
import { auth } from '#core/auth/auth.middleware';
import { guard } from '#core/guard';
import { ModuleRouter } from '#core/router/ModuleRouter';
import { controller } from '#core/router/bindController';
import { hasEventPermission } from '#app/event/event.guard';
import { FundTransferService } from '#app/fundTransfer/fund-transfer.service';
import { FundTransferController } from '#app/fundTransfer/fund-transfer.controller';

@injectable()
export class FundTransferRouter extends ModuleRouter {
  constructor(
    @inject(FundTransferService)
    private readonly transferService: FundTransferService,
    @inject(FundTransferController)
    private readonly transferController: FundTransferController,
  ) {
    super();
  }

  protected registerBindings() {
    this.bindModel('fundTransfer', (req, id) => {
      const event = req.modelOrFail('event');
      return this.transferService.getTransferById(event.id, id);
    });
  }

  // Seeing transfers goes with the full expense view, like income: it is the
  // event's own money, never someone's balance.
  protected defineRoutes() {
    this.router.use(auth());

    this.router.get(
      '/',
      guard(hasEventPermission('event.expenses.view')),
      controller(this.transferController, 'index'),
    );
    this.router.get(
      '/:fundTransferId',
      guard(hasEventPermission('event.expenses.view')),
      controller(this.transferController, 'show'),
    );
    this.router.post(
      '/',
      guard(hasEventPermission('event.transfers.create')),
      controller(this.transferController, 'store'),
    );
    this.router.patch(
      '/:fundTransferId',
      guard(hasEventPermission('event.transfers.edit')),
      controller(this.transferController, 'update'),
    );
    this.router.delete(
      '/:fundTransferId',
      guard(hasEventPermission('event.transfers.delete')),
      controller(this.transferController, 'destroy'),
    );
  }
}
