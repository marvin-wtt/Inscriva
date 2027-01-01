import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';
import { faker } from '@faker-js/faker/locale/en';

const defaultTriggers = [
  'registration_confirmed',
  'registration_waitlisted',
  'registration_waitlist_accepted',
  'registration_updated',
  'registration_canceled',
];

/** For a template created along with its event. */
type NestedOverrides = Omit<Overrides<'MessageTemplate'>, 'eventId'>;

export const MessageTemplateFactory = {
  build: (
    data: NestedOverrides = {},
  ): Omit<CreateInput<'MessageTemplate'>, 'eventId'> => {
    return {
      trigger: data.trigger ?? faker.lorem.slug(2),
      subject: data.subject ?? faker.lorem.sentence(),
      body: data.body ?? faker.lorem.paragraphs(1),
      ...data,
    };
  },

  buildDefaults: (
    countries: string[],
    builder?: (trigger: string) => Omit<NestedOverrides, 'trigger'>,
  ) => {
    return countries.flatMap((country) =>
      defaultTriggers.map((trigger) =>
        MessageTemplateFactory.build({
          group: country,
          trigger,
          ...builder?.(trigger),
        }),
      ),
    );
  },

  create: async (data: Overrides<'MessageTemplate', 'eventId'>) => {
    return models().MessageTemplate.create({
      ...MessageTemplateFactory.build(data),
      eventId: data.eventId,
    });
  },
};
