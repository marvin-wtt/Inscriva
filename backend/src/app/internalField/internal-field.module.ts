import type { AppModule, AppRouter, BindOptions } from '#core/base/AppModule';
import { resolve } from '#core/ioc/container';
import { InternalFieldDefinitions } from '#app/internalField/internal-field.definitions';
import { InternalFieldService } from '#app/internalField/internal-field.service';
import { InternalFieldController } from '#app/internalField/internal-field.controller';
import { InternalFieldRouter } from '#app/internalField/internal-field.routes';

/**
 * What the team notes about each participant (architecture/internal-fields.md).
 * Fields are part of the event, so the event's own permissions cover them.
 */
export class InternalFieldModule implements AppModule {
  bindContainers(options: BindOptions) {
    options.bind(InternalFieldDefinitions).toSelf().inSingletonScope();
    options.bind(InternalFieldService).toSelf().inSingletonScope();
    options.bind(InternalFieldController).toSelf().inSingletonScope();
    options.bind(InternalFieldRouter).toSelf().inSingletonScope();
  }

  registerApiRoutes(router: AppRouter): void {
    router.useRouter(
      '/events/:eventId/internal-fields',
      resolve(InternalFieldRouter),
    );
  }
}
