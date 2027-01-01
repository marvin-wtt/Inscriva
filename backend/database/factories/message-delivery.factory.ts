import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';
import { faker } from '@faker-js/faker/locale/en';

export const MessageDeliveryFactory = {
  build: (
    data: Overrides<'MessageDelivery', 'registrationId'>,
  ): CreateInput<'MessageDelivery'> => {
    return {
      subject: faker.lorem.sentence(),
      body: faker.lorem.paragraphs(3),
      ...data,
    };
  },

  create: async (data: Overrides<'MessageDelivery', 'registrationId'>) => {
    return models().MessageDelivery.create(MessageDeliveryFactory.build(data));
  },
};
