import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';
import { createOwner } from './organization.factory';

export const OrganizationMemberFactory = {
  build: (
    data: Overrides<'OrganizationMember', 'organizationId'>,
  ): CreateInput<'OrganizationMember'> => {
    return {
      role: 'MEMBER',
      ...data,
    };
  },

  create: async (data: Overrides<'OrganizationMember'> = {}) => {
    return models().OrganizationMember.create(
      OrganizationMemberFactory.build({
        ...data,
        organizationId: data.organizationId ?? (await createOwner()),
      }),
    );
  },
};
