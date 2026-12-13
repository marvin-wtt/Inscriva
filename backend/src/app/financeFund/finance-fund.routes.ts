import { inject, injectable } from 'inversify';
import { auth } from '#core/auth/auth.middleware';
import { and, guard, or } from '#core/guard';
import { ModuleRouter } from '#core/router/ModuleRouter';
import { controller } from '#core/router/bindController';
import { hasEventPermission } from '#app/event/event.guard';
import { financeMember, financesUnlocked } from '#app/finance/finance.guard';
import { FinanceFundService } from '#app/financeFund/finance-fund.service';
import { FinanceFundController } from '#app/financeFund/finance-fund.controller';

@injectable()
export class FinanceFundRouter extends ModuleRouter {
  constructor(
    @inject(FinanceFundService)
    private readonly fundService: FinanceFundService,
    @inject(FinanceFundController)
    private readonly fundController: FinanceFundController,
  ) {
    super();
  }

  protected registerBindings() {
    this.bindModel('financeFund', (req, id) => {
      const event = req.modelOrFail('event');
      return this.fundService.getFundById(event.id, id);
    });
  }

  protected defineRoutes() {
    this.router.use(auth());

    // Every use is a write: none while the finances are locked.
    const configure = guard(
      and(hasEventPermission('event.finances.configure'), financesUnlocked),
    );
    // Recording expenses names a fund, and fees land in one.
    const read = guard(
      or(financeMember, hasEventPermission('event.payments.view')),
    );

    this.router.get('/', read, controller(this.fundController, 'index'));
    this.router.get(
      '/fee-funds',
      read,
      controller(this.fundController, 'feeFunds'),
    );
    this.router.put(
      '/fee-funds',
      configure,
      controller(this.fundController, 'updateFeeFunds'),
    );
    this.router.post('/', configure, controller(this.fundController, 'store'));
    this.router.put(
      '/order',
      configure,
      controller(this.fundController, 'order'),
    );
    this.router.patch(
      '/:financeFundId',
      configure,
      controller(this.fundController, 'update'),
    );
    this.router.delete(
      '/:financeFundId',
      configure,
      controller(this.fundController, 'destroy'),
    );
  }
}
