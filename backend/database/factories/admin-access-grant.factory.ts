import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';

type AdminAccessGrantFactoryInput = Overrides<'AdminAccessGrant'> &
  Pick<CreateInput<'AdminAccessGrant'>, 'userId' | 'scope' | 'scopeId'>;

export const AdminAccessGrantFactory = {
  build: (
    data: AdminAccessGrantFactoryInput,
  ): CreateInput<'AdminAccessGrant'> => {
    return {
      reason: 'Support request',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      ...data,
    };
  },

  create: async (data: AdminAccessGrantFactoryInput) => {
    return models().AdminAccessGrant.create(
      AdminAccessGrantFactory.build(data),
    );
  },
};
