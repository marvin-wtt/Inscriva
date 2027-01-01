import { faker } from '@faker-js/faker/locale/en';

import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';

export const InternalFieldFactory = {
  build: (
    data: Overrides<'InternalField', 'eventId'>,
  ): CreateInput<'InternalField'> => {
    return {
      key: data.key ?? faker.string.alpha({ length: 12, casing: 'lower' }),
      label: { en: faker.commerce.productName() },
      type: 'TEXT',
      ...data,
    };
  },

  create: async (data: Overrides<'InternalField', 'eventId'>) => {
    return models().InternalField.create(InternalFieldFactory.build(data));
  },
};
