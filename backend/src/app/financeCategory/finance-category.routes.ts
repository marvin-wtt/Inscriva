import { inject, injectable } from 'inversify';
import { auth } from '#core/auth/auth.middleware';
import { and, guard } from '#core/guard';
import { ModuleRouter } from '#core/router/ModuleRouter';
import { controller } from '#core/router/bindController';
import { hasEventPermission } from '#app/event/event.guard';
import { financeMember, financesUnlocked } from '#app/finance/finance.guard';
import { FinanceCategoryService } from '#app/financeCategory/finance-category.service';
import { FinanceCategoryController } from '#app/financeCategory/finance-category.controller';

@injectable()
export class FinanceCategoryRouter extends ModuleRouter {
  constructor(
    @inject(FinanceCategoryService)
    private readonly categoryService: FinanceCategoryService,
    @inject(FinanceCategoryController)
    private readonly categoryController: FinanceCategoryController,
  ) {
    super();
  }

  protected registerBindings() {
    this.bindModel('financeCategory', (req, id) => {
      const event = req.modelOrFail('event');
      return this.categoryService.getCategoryById(event.id, id);
    });
  }

  protected defineRoutes() {
    this.router.use(auth());

    // Every use is a write: none while the finances are locked.
    const configure = guard(
      and(hasEventPermission('event.finances.configure'), financesUnlocked),
    );

    // Everyone who records expenses needs the picker.
    this.router.get(
      '/',
      guard(financeMember),
      controller(this.categoryController, 'index'),
    );
    this.router.post(
      '/',
      configure,
      controller(this.categoryController, 'store'),
    );
    this.router.put(
      '/order',
      configure,
      controller(this.categoryController, 'order'),
    );
    this.router.patch(
      '/:financeCategoryId',
      configure,
      controller(this.categoryController, 'update'),
    );
    this.router.delete(
      '/:financeCategoryId',
      configure,
      controller(this.categoryController, 'destroy'),
    );
  }
}
