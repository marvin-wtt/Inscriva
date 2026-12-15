import { fakerDE as faker } from '@faker-js/faker';
import { Prisma } from '#generated/prisma/client.js';
import prisma from '../client.js';

export const EventNoteFactory = {
  build: (
    data: Partial<Prisma.EventNoteCreateInput> = {},
  ): Prisma.EventNoteCreateInput => {
    return {
      title: { default: faker.lorem.words(3) },
      body: { default: faker.lorem.paragraph() },
      icon: 'info',
      event: {},
      ...data,
    };
  },

  create: async (data: Partial<Prisma.EventNoteCreateInput> = {}) => {
    return prisma.eventNote.create({
      data: EventNoteFactory.build(data),
    });
  },
};
