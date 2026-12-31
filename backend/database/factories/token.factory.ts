import { fakerDE as faker } from '@faker-js/faker';
import { TokenType } from '#core/database/models';
import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';

export const TokenFactory = {
  build: (data: Overrides<'Token', 'userId'>): CreateInput<'Token'> => {
    return {
      expiresAt: faker.date.future({
        years: 1,
      }),
      blacklisted: false,
      tokenHash: faker.string.hexadecimal({
        length: 64,
        casing: 'lower',
        prefix: '',
      }),
      type: faker.helpers.enumValue(TokenType),
      ...data,
    };
  },

  create: async (data: Overrides<'Token', 'userId'>) => {
    return models().Token.create(TokenFactory.build(data));
  },
};
