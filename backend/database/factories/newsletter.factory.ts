import { fakerEN as faker } from '@faker-js/faker';

import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';
import { createOwner } from './organization.factory';

export const NewsletterFactory = {
  build: (
    data: Overrides<'Newsletter', 'organizationId'>,
  ): CreateInput<'Newsletter'> => {
    return {
      name: faker.lorem.words(3),
      description: faker.lorem.sentence(),
      replyTo: faker.internet.exampleEmail().toLowerCase(),
      ...data,
    };
  },

  create: async (data: Overrides<'Newsletter'> = {}) => {
    return models().Newsletter.create(
      NewsletterFactory.build({
        ...data,
        organizationId: data.organizationId ?? (await createOwner()),
      }),
    );
  },
};
