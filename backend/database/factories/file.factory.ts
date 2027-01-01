import { faker } from '@faker-js/faker/locale/en';

import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';

export const FileFactory = {
  build: (data: Overrides<'File'> = {}): CreateInput<'File'> => {
    return {
      accessLevel: 'public',
      storageLocation: 'disk',
      name: faker.string.uuid() + 'pdf',
      type: 'application/pdf',
      size: faker.number.int({ min: 0, max: 1e6 }),
      originalName: faker.system.fileName(),
      ...data,
    };
  },

  create: async (data: Overrides<'File'> = {}) => {
    return models().File.create(FileFactory.build(data));
  },
};
