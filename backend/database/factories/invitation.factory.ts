import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';
import { faker } from '@faker-js/faker/locale/en';

export const InvitationFactory = {
  build: (
    data: Overrides<'EventInvitation'> = {},
  ): CreateInput<'EventInvitation'> => {
    return {
      email: faker.internet.exampleEmail().toLowerCase(),
      ...data,
    };
  },

  create: async (data: Overrides<'EventInvitation'> = {}) => {
    return models().EventInvitation.create(InvitationFactory.build(data));
  },
};
