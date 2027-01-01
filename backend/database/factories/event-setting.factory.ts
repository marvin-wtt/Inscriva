import { SETTING_KEYS } from '@inscriva/common/settings';
import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';

export const EventSettingFactory = {
  build: (
    data: Overrides<'EventSetting', 'eventId'>,
  ): CreateInput<'EventSetting'> => {
    return {
      key: SETTING_KEYS.ROOM_PLANNER,
      data: {
        skipGenderFilter: false,
        skipRoleFilter: false,
      },
      ...data,
    };
  },

  create: async (data: Overrides<'EventSetting', 'eventId'>) => {
    return models().EventSetting.create(EventSettingFactory.build(data));
  },
};
