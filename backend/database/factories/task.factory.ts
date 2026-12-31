import { fakerDE as faker } from '@faker-js/faker';

import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';

export const TaskFactory = {
  build: (data: Overrides<'Task', 'eventId'>): CreateInput<'Task'> => {
    return {
      title: faker.lorem.words(3),
      notes: faker.lorem.sentence(),
      dueDate: faker.date.future().toISOString().split('T')[0],
      completed: false,
      ...data,
    };
  },

  create: async (data: Overrides<'Task', 'eventId'>) => {
    return models().Task.create(TaskFactory.build(data));
  },
};
