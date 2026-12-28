import type { AppModule, AppRouter, BindOptions } from '#core/base/AppModule';
import { resolve } from '#core/ioc/container';
import { SETTING_KEYS } from '@inscriva/common/settings';
import { SettingsRegistry } from '#app/setting/setting.registry';
import { InternalFieldDefinitions } from '#app/internalField/internal-field.definitions';
import { InternalFieldService } from '#app/internalField/internal-field.service';
import { InternalFieldController } from '#app/internalField/internal-field.controller';
import { InternalFieldRouter } from '#app/internalField/internal-field.routes';
import { InternalFieldSettingsValidation } from '#app/internalField/internal-field.validation';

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

  configure(): void {
    resolve(SettingsRegistry).register(SETTING_KEYS.INTERNAL_FIELDS, {
      schema: InternalFieldSettingsValidation,
      viewPermission: 'event.view',
      editPermission: 'event.edit',
    });
  }

  registerApiRoutes(router: AppRouter): void {
    router.useRouter(
      '/events/:eventId/internal-fields',
      resolve(InternalFieldRouter),
    );
  }
}
