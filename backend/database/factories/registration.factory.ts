import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';
import { faker } from '@faker-js/faker/locale/en';
import {
  nextPaymentReference,
  randomReferenceCode,
} from '#app/finance/finance.sequence';

export const RegistrationFactory = {
  build: (
    data: Overrides<'Registration', 'eventId'>,
  ): CreateInput<'Registration'> => {
    return {
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      role: 'participant',
      gender: faker.helpers.arrayElement(['m', 'f']),
      dateOfBirth: faker.date
        .birthdate({
          mode: 'age',
          min: 6,
          max: 17,
        })
        .toISOString()
        .slice(0, 10),
      emails: [faker.internet.exampleEmail().toLowerCase()],
      phoneNumbers: [faker.phone.number({ style: 'international' })],
      street: faker.location.street(),
      city: faker.location.city(),
      zipCode: faker.location.zipCode(),
      country: faker.helpers.arrayElement(['gb', 'fr']),
      status: 'ACCEPTED',
      // Unique for a new event; `create` takes the event's next reference.
      paymentReference: `${randomReferenceCode()}-0001`,
      data: {},
      ...data,
    };
  },

  create: async (data: Overrides<'Registration', 'eventId'>) => {
    const { eventId } = data;
    const paymentReference =
      data.paymentReference ?? (await nextPaymentReference(eventId));

    return models().Registration.create(
      RegistrationFactory.build({
        ...data,
        paymentReference,
      }),
    );
  },
};
