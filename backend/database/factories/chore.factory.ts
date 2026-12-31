import { models } from '#core/database/orm.client';
import { fakerDE as faker } from '@faker-js/faker';

import type { CreateInput, Overrides } from './overrides';

export const ChoreFactory = {
  build: (data: Overrides<'Chore', 'eventId'>): CreateInput<'Chore'> => {
    return {
      name: { default: faker.lorem.words(2) },
      ...data,
    };
  },

  create: async (data: Overrides<'Chore', 'eventId'>) => {
    return models()
      .Chore.include('slots', (slots) =>
        slots.orderBy((slot) => slot.sortOrder.asc()),
      )
      .create(ChoreFactory.build(data));
  },
};
