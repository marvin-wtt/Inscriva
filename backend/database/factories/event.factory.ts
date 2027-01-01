import { faker } from '@faker-js/faker/locale/en';
import type { PerGroup } from '@inscriva/common/entities';
import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';
import { MessageTemplateFactory } from './message-template.factory';
import { createOwner } from './organization.factory';
import { randomReferenceCode } from '#app/finance/finance.sequence';

export const EventFactory = {
  build: (data: Overrides<'Event', 'organizationId'>): CreateInput<'Event'> => {
    const minAge = faker.number.int({ min: 1, max: 20 });
    const maxAge = faker.number.int({ min: minAge, max: 21 });

    const startAt = faker.date.future();
    const endAt = faker.date.future({
      refDate: startAt,
    });

    const createdAt = faker.date.past();
    const updatedAt = faker.date.between({
      from: createdAt,
      to: new Date(),
    });

    const maxParticipants = faker.number.int({ min: 1, max: 100 });

    const countries = (data.countries ?? ['de']) as string[];
    // Minor units.
    const price = (data.price ??
      faker.number.int({ min: 0, max: 1000 }) * 100) as PerGroup<number>;
    return {
      listed: faker.datatype.boolean(),
      countries,
      name: { default: faker.lorem.word() },
      organizer: faker.company.name(),
      contactEmail: faker.internet.exampleEmail().toLowerCase(),
      maxParticipants,
      minAge,
      maxAge,
      startAt,
      endAt,
      price,
      location: { default: faker.location.city() },
      form: {},
      themes: {},
      createdAt,
      updatedAt,
      messageTemplates: (templates) =>
        templates.create(MessageTemplateFactory.buildDefaults(countries)),
      registrationOpensAt: faker.date.past(),
      finance: (finance) =>
        finance.create({ referenceCode: randomReferenceCode() }),
      // Fees without a group default fall back to the first fund.
      financeFunds: (funds) => funds.create({ name: { en: 'Shared funds' } }),
      ...data,
    };
  },

  create: async (data: Overrides<'Event'> = {}) => {
    return models().Event.create(
      EventFactory.build({
        ...data,
        organizationId: data.organizationId ?? (await createOwner()),
      }),
    );
  },
};
