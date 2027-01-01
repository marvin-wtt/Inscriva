import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';

export const EventManagerFactory = {
  build: (
    data: Overrides<'EventManager', 'eventId'>,
  ): CreateInput<'EventManager'> => {
    return {
      role: 'DIRECTOR',
      ...data,
    };
  },

  create: async (data: Overrides<'EventManager', 'eventId'>) => {
    return models().EventManager.create(EventManagerFactory.build(data));
  },
};
