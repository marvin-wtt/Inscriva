import { fakerEN as faker } from '@faker-js/faker';

import type { PrivacyNoticeContent } from '@inscriva/common/privacy';
import {
  PrivacyNoticeFactory,
  completePrivacyNoticeContent,
} from './privacy-notice.factory.js';
import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';

interface OrganizationFactoryOptions {
  /**
   * The notice to publish for the organization, or `null` for none — the state
   * that blocks verification. Defaults to a complete one, because an
   * organization without a published notice cannot be verified and that is the
   * uncommon case in tests.
   */
  privacyNotice?: PrivacyNoticeContent | null;
}

export const OrganizationFactory = {
  build: (
    data: Overrides<'Organization'> = {},
  ): CreateInput<'Organization'> => {
    return {
      name: faker.company.name(),
      verificationStatus: 'VERIFIED',
      contactEmail: faker.internet.exampleEmail().toLowerCase(),
      phone: faker.phone.number(),
      website: faker.internet.url(),
      country: 'de',
      addressStreet: faker.location.streetAddress(),
      addressZipCode: faker.location.zipCode(),
      addressCity: faker.location.city(),
      registrationNumber: faker.string.alphanumeric(10).toUpperCase(),
      // Every status but a draft has been submitted.
      submittedAt: data.verificationStatus === 'DRAFT' ? null : new Date(),
      ...data,
    };
  },

  create: async (
    data: Overrides<'Organization'> = {},
    options: OrganizationFactoryOptions = {},
  ) => {
    const organization = await models().Organization.create(
      OrganizationFactory.build(data),
    );

    const { privacyNotice = completePrivacyNoticeContent() } = options;
    if (privacyNotice) {
      await PrivacyNoticeFactory.createPublished(
        organization.id,
        privacyNotice,
      );
    }

    return organization;
  },
};

/** An organization for a row whose caller named none. Returns its id. */
export async function createOwner(): Promise<string> {
  const { id } = await OrganizationFactory.create({}, { privacyNotice: null });

  return id;
}
