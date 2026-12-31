import { fakerDE as faker } from '@faker-js/faker';

import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';

export const ChoreAssignmentFactory = {
  build: (
    data: Overrides<'ChoreAssignment', 'eventId' | 'choreId'>,
  ): CreateInput<'ChoreAssignment'> => {
    return {
      rotationUnit: 'PERSON',
      date: faker.date.future().toISOString().slice(0, 10),
      ...data,
    };
  },

  create: async (data: Overrides<'ChoreAssignment', 'eventId' | 'choreId'>) => {
    return models().ChoreAssignment.create(ChoreAssignmentFactory.build(data));
  },
};
