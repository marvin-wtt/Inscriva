import { fakerDE as faker } from '@faker-js/faker';

import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';

export const RoomFactory = {
  build: (data: Overrides<'Room', 'eventId'>): CreateInput<'Room'> => {
    return {
      name: { default: faker.string.alpha() },
      ...data,
    };
  },

  create: async (data: Overrides<'Room', 'eventId'>) => {
    return models().Room.create(RoomFactory.build(data));
  },
};
