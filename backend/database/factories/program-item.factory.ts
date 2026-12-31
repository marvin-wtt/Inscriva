import { fakerDE as faker } from '@faker-js/faker';

import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';

export const ProgramItemFactory = {
  build: (
    data: Overrides<'ProgramItem', 'eventId'>,
  ): CreateInput<'ProgramItem'> => {
    return {
      title: { default: faker.lorem.words(3) },
      date: faker.date.future().toISOString().split('T')[0],
      time: '10:00',
      duration: faker.number.int({ min: 30, max: 120 }),
      color: faker.color.human(),
      plan: 'both',
      ...data,
    };
  },

  create: async (data: Overrides<'ProgramItem', 'eventId'>) => {
    return models().ProgramItem.create(ProgramItemFactory.build(data));
  },
};
