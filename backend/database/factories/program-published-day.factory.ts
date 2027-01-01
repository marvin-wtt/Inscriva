import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';

export const ProgramPublishedDayFactory = {
  build: (
    data: Overrides<'ProgramPublishedDay', 'eventId'>,
  ): CreateInput<'ProgramPublishedDay'> => {
    return {
      date: new Date().toISOString().split('T')[0],
      plan: 'both',
      ...data,
    };
  },

  create: async (data: Overrides<'ProgramPublishedDay', 'eventId'>) => {
    return models().ProgramPublishedDay.create(
      ProgramPublishedDayFactory.build(data),
    );
  },
};
