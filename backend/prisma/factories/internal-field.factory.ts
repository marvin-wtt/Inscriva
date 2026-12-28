import { faker } from '@faker-js/faker/locale/en';
import type { Prisma } from '#generated/prisma/client.js';
import prisma from '../client.js';

export const InternalFieldFactory = {
  build: (
    data: Partial<Prisma.InternalFieldCreateInput> = {},
  ): Prisma.InternalFieldCreateInput => {
    return {
      event: data.event! ?? undefined,
      key: data.key ?? faker.string.alpha({ length: 12, casing: 'lower' }),
      label: { en: faker.commerce.productName() },
      type: 'TEXT',
      ...data,
    };
  },

  create: async (data: Partial<Prisma.InternalFieldCreateInput> = {}) => {
    return prisma.internalField.create({
      data: InternalFieldFactory.build(data),
    });
  },
};
