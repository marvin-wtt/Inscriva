import type { SettingKey } from '@inscriva/common/settings';
import { models } from '#core/database/orm.client';
import { injectable } from 'inversify';

@injectable()
export class SettingService {
  async getSetting(eventId: string, key: SettingKey) {
    return models().EventSetting.where({ eventId, key }).first();
  }

  async querySettings(eventId: string) {
    return models().EventSetting.where({ eventId }).all();
  }

  async upsertSetting(
    eventId: string,
    key: SettingKey,
    data: Record<string, unknown>,
  ) {
    return models().EventSetting.upsert({
      create: { eventId, key, data },
      update: { data },
      conflictOn: ['eventId', 'key'],
    });
  }
}
