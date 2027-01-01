import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';
import { faker } from '@faker-js/faker/locale/en';

export const MessageFactory = {
  build: (data: Overrides<'Message', 'eventId'>): CreateInput<'Message'> => {
    return {
      subject: faker.lorem.sentence(),
      body: faker.lorem.paragraphs(1),
      ...data,
    };
  },

  create: async (data: Overrides<'Message', 'eventId'>) => {
    return models().Message.create(MessageFactory.build(data));
  },
};
