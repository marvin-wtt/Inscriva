import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';

export const BedFactory = {
  build: (data: Overrides<'Bed', 'roomId'>): CreateInput<'Bed'> => {
    return {
      ...data,
    };
  },

  create: async (data: Overrides<'Bed', 'roomId'>) => {
    return models().Bed.create(BedFactory.build(data));
  },
};
