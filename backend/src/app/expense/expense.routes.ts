import { inject, injectable } from 'inversify';
import { auth } from '#core/auth/auth.middleware';
import { and, guard } from '#core/guard';
import { ModuleRouter } from '#core/router/ModuleRouter';
import { controller } from '#core/router/bindController';
import { hasEventPermission, hasEventView } from '#app/event/event.guard';
import { ExpenseService } from '#app/expense/expense.service';
import { ExpenseController } from '#app/expense/expense.controller';
import { financesUnlocked } from '#app/finance/finance.guard';
import { ReceiptScanController } from '#app/receiptScan/receipt-scan.controller';
import { receiptScanLimiter } from '#app/receiptScan/receipt-scan.middleware';

@injectable()
export class ExpenseRouter extends ModuleRouter {
  constructor(
    @inject(ExpenseService) private readonly expenseService: ExpenseService,
    @inject(ExpenseController)
    private readonly expenseController: ExpenseController,
    @inject(ReceiptScanController)
    private readonly receiptScanController: ReceiptScanController,
  ) {
    super();
  }

  protected registerBindings() {
    this.bindModel(
      'expense',
      (req, id) => {
        const event = req.modelOrFail('event');
        return this.expenseService.getExpenseById(event.id, id);
      },
      { ownedBy: ['createdByUserId', 'paidByUserId'] },
    );
  }

  protected defineRoutes() {
    this.router.use(auth());

    this.router.get(
      '/',
      guard(hasEventView('event.expenses.view')),
      controller(this.expenseController, 'index'),
    );
    // Ahead of `/:expenseId`, which would take "scan" for an id.
    this.router.get(
      '/scan',
      guard(hasEventPermission('event.expenses.create')),
      controller(this.receiptScanController, 'status'),
    );
    this.router.post(
      '/scan',
      guard(and(hasEventPermission('event.expenses.create'), financesUnlocked)),
      receiptScanLimiter,
      controller(this.receiptScanController, 'scan'),
    );
    this.router.get(
      '/:expenseId',
      guard(hasEventPermission('event.expenses.view', { own: 'expense' })),
      controller(this.expenseController, 'show'),
    );
    this.router.post(
      '/',
      guard(and(hasEventPermission('event.expenses.create'), financesUnlocked)),
      controller(this.expenseController, 'store'),
    );
    this.router.patch(
      '/:expenseId',
      guard(
        and(
          hasEventPermission('event.expenses.edit', { own: 'expense' }),
          financesUnlocked,
        ),
      ),
      controller(this.expenseController, 'update'),
    );
    this.router.delete(
      '/:expenseId',
      guard(
        and(
          hasEventPermission('event.expenses.delete', { own: 'expense' }),
          financesUnlocked,
        ),
      ),
      controller(this.expenseController, 'destroy'),
    );
  }
}
