import { fakerDE as faker } from '@faker-js/faker';
import { Prisma, TokenType } from '#generated/prisma/client.js';
import prisma from '../client.js';

type PartialExcept<T, K extends keyof T> = Partial<Omit<T, K>> & Pick<T, K>;

export const TokenFactory = {
  build: (
    data: PartialExcept<Prisma.TokenCreateInput, 'user'>,
  ): Prisma.TokenCreateInput => {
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

  create: async (data: PartialExcept<Prisma.TokenCreateInput, 'user'>) => {
    return prisma.token.create({
      data: TokenFactory.build(data),
    });
  },
};
