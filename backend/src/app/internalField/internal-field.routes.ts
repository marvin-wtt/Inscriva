import { inject, injectable } from 'inversify';
import { auth } from '#core/auth/auth.middleware';
import { and, guard } from '#core/guard';
import { ModuleRouter } from '#core/router/ModuleRouter';
import { controller } from '#core/router/bindController';
import { hasEventPermission } from '#app/event/event.guard';
import { InternalFieldService } from '#app/internalField/internal-field.service';
import { InternalFieldController } from '#app/internalField/internal-field.controller';

@injectable()
export class InternalFieldRouter extends ModuleRouter {
  constructor(
    @inject(InternalFieldService)
    private readonly internalFieldService: InternalFieldService,
    @inject(InternalFieldController)
    private readonly internalFieldController: InternalFieldController,
  ) {
    super();
  }

  protected registerBindings() {
    this.bindModel('internalField', (req, id) => {
      const event = req.modelOrFail('event');
      return this.internalFieldService.getFieldById(event.id, id);
    });
  }

  protected defineRoutes() {
    this.router.use(auth());

    this.router.get(
      '/',
      guard(hasEventPermission('event.view')),
      controller(this.internalFieldController, 'index'),
    );
    this.router.post(
      '/',
      guard(hasEventPermission('event.edit')),
      controller(this.internalFieldController, 'store'),
    );
    this.router.patch(
      '/:internalFieldId',
      guard(hasEventPermission('event.edit')),
      controller(this.internalFieldController, 'update'),
    );
    // Deletes registration data too, which an organization's administrators
    // have no right to although they may edit the event.
    this.router.delete(
      '/:internalFieldId',
      guard(
        and(
          hasEventPermission('event.edit'),
          hasEventPermission('event.registrations.edit'),
        ),
      ),
      controller(this.internalFieldController, 'destroy'),
    );
  }
}
