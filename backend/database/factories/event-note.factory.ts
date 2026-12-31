import { fakerDE as faker } from '@faker-js/faker';

import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';

export const EventNoteFactory = {
  build: (
    data: Overrides<'EventNote', 'eventId'>,
  ): CreateInput<'EventNote'> => {
    return {
      title: { default: faker.lorem.words(3) },
      body: { default: faker.lorem.paragraph() },
      icon: 'info',
      ...data,
    };
  },

  create: async (data: Overrides<'EventNote', 'eventId'>) => {
    return models().EventNote.create(EventNoteFactory.build(data));
  },
};
