import { fakerEN as faker } from '@faker-js/faker';

import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';
import crypto from 'crypto';

const token = () => crypto.randomBytes(32).toString('hex');

/** Confirmed by default; `pending` builds one still awaiting the opt-in. */
export const NewsletterSubscriberFactory = {
  build: (
    data: Overrides<'NewsletterSubscriber', 'newsletterId'>,
  ): CreateInput<'NewsletterSubscriber'> => {
    const subscribedAt = data.subscribedAt ?? new Date();

    return {
      email: faker.internet.exampleEmail().toLowerCase(),
      name: faker.person.fullName(),
      unsubscribeToken: token(),
      subscribedAt,
      consentedAt: subscribedAt,
      confirmedAt: subscribedAt,
      ...data,
    };
  },

  create: async (data: Overrides<'NewsletterSubscriber', 'newsletterId'>) => {
    return models().NewsletterSubscriber.create(
      NewsletterSubscriberFactory.build(data),
    );
  },

  pending: async (data: Overrides<'NewsletterSubscriber', 'newsletterId'>) => {
    const subscribedAt = data.subscribedAt ?? new Date();

    return NewsletterSubscriberFactory.create({
      confirmedAt: null,
      confirmationToken: token(),
      confirmationSentAt: subscribedAt,
      ...data,
    });
  },
};
