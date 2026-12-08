import { auth } from '#core/auth/auth.middleware';
import { guard } from '#core/guard';
import { hasEventPermission } from '#app/event/event.guard';
import { RoommatePreferenceController } from './roommate-preference.controller.js';
import { controller } from '#core/router/bindController';
import { ModuleRouter } from '#core/router/ModuleRouter';
import { RegistrationService } from '#app/registration/registration.service';
import { inject, injectable } from 'inversify';

@injectable()
export class RoommatePreferenceRouter extends ModuleRouter {
  constructor(
    @inject(RoommatePreferenceController)
    private readonly preferenceController: RoommatePreferenceController,
    @inject(RegistrationService)
    private readonly registrationService: RegistrationService,
  ) {
    super();
  }

  protected registerBindings() {
    this.bindModel('registration', (req, id) => {
      const event = req.model('event');
      if (!event) {
        return null;
      }
      return this.registrationService.getRegistrationById(event.id, id);
    });
  }

  protected defineRoutes() {
    this.router.get(
      '/',
      auth(),
      guard(hasEventPermission('event.rooms.view')),
      controller(this.preferenceController, 'index'),
    );
    this.router.put(
      '/:registrationId',
      auth(),
      guard(hasEventPermission('event.rooms.beds.edit')),
      controller(this.preferenceController, 'update'),
    );
  }
}
