import { RegistrationFactory } from '../../factories';
import { E2E_CONTACTS_EVENT_ID, E2E_GROUP_EVENT_ID } from './event.seeder.js';

export async function seedE2eRegistrations(): Promise<void> {
  await RegistrationFactory.create({
    firstName: 'Tom',
    lastName: 'Smith',
    emails: ['tom.smith@example.com'],
    phoneNumbers: ['+49 151 23456789'],
    status: 'ACCEPTED',
    country: 'de',
    event: { connect: { id: '01JHP0CXJFR4MQS8SF1HQJCY38' } },
  });

  // For moving a registration to the other group.
  await RegistrationFactory.create({
    firstName: 'Lena',
    lastName: 'Weber',
    emails: ['lena.weber@example.com'],
    phoneNumbers: ['+49 160 98765432'],
    status: 'ACCEPTED',
    group: 'de',
    country: 'de',
    // The participant table shows the answers, so the row needs them.
    data: {
      first_name: 'Lena',
      address: {
        address: 'Hauptstraße 1',
        zip_code: '10115',
        city: 'Berlin',
        country: 'de',
      },
    },
    event: { connect: { id: E2E_GROUP_EVENT_ID } },
  });

  // Two emergency contacts, each name to be read next to its number.
  await RegistrationFactory.create({
    firstName: 'Mia',
    lastName: 'Klein',
    emails: ['mia.klein@example.com'],
    phoneNumbers: [],
    status: 'ACCEPTED',
    country: 'de',
    data: {
      first_name: 'Mia',
      emergency_contacts: [
        { description: 'Mother', phone_number: '+49 170 1111111' },
        { description: 'Father', phone_number: '+49 170 2222222' },
      ],
    },
    event: { connect: { id: E2E_CONTACTS_EVENT_ID } },
  });
}
