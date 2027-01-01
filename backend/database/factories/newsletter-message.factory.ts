import { fakerEN as faker } from '@faker-js/faker';
import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';

export const NewsletterMessageFactory = {
  build: (
    data: Overrides<'NewsletterMessage', 'newsletterId'>,
  ): CreateInput<'NewsletterMessage'> => {
    return {
      subject: faker.lorem.sentence({ min: 4, max: 8 }),
      body: `<p>${faker.lorem.paragraph()}</p><p>${faker.lorem.paragraph()}</p>`,
      recipientCount: faker.number.int({ min: 5, max: 50 }),
      ...data,
    };
  },

  create: async (data: Overrides<'NewsletterMessage', 'newsletterId'>) => {
    return models().NewsletterMessage.create(
      NewsletterMessageFactory.build(data),
    );
  },
};
