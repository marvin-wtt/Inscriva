import type { AppModule, AppRouter, BindOptions } from '#core/base/AppModule';
import { TableTemplateRouter } from '#app/tableTemplate/table-template.routes';
import type { ScopedPermissions } from '@inscriva/common/permissions';
import { resolve } from '#core/ioc/container';
import { TableTemplateService } from '#app/tableTemplate/table-template.service';
import { TableTemplateController } from '#app/tableTemplate/table-template.controller';
import { TableSettingsValidation } from '#app/tableTemplate/table-template.settings.validation';
import { SettingsRegistry } from '#app/setting/setting.registry';
import { SETTING_KEYS } from '@inscriva/common/settings';

export class TableTemplateModule implements AppModule {
  bindContainers(options: BindOptions) {
    options.bind(TableTemplateService).toSelf().inSingletonScope();
    options.bind(TableTemplateController).toSelf().inSingletonScope();
    options.bind(TableTemplateRouter).toSelf().inSingletonScope();
  }

  configure(): void {
    // How the team's tables look, not personal data: every viewer follows it.
    resolve(SettingsRegistry).register(SETTING_KEYS.TABLES, {
      schema: TableSettingsValidation,
      viewPermission: 'event.table_templates.view',
      editPermission: 'event.table_templates.edit',
    });
  }

  registerApiRoutes(router: AppRouter): void {
    router.useRouter(
      '/events/:eventId/table-templates',
      resolve(TableTemplateRouter),
    );
  }

  registerPermissions(): ScopedPermissions {
    return {
      event: {
        DIRECTOR: [
          'event.table_templates.view',
          'event.table_templates.create',
          'event.table_templates.edit',
          'event.table_templates.delete',
        ],
        COORDINATOR: [
          'event.table_templates.view',
          'event.table_templates.create',
          'event.table_templates.edit',
          'event.table_templates.delete',
        ],
        COUNSELOR: ['event.table_templates.view'],
        VIEWER: ['event.table_templates.view'],
      },
    };
  }
}
