import { fakerDE as faker } from '@faker-js/faker';

import { models } from '#core/database/orm.client';
import type { CreateInput, Overrides } from './overrides';
import bcrypt from 'bcryptjs';
import { encryptTotpSecret } from '#app/totp/totp.secret';

/** The TOTP secret of administrators the factory creates. */
const ADMIN_TOTP_SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

type UserOverrides = Omit<Overrides<'User'>, 'twoFactor'> & {
  /** With the plain secret; the app stores it encrypted. */
  twoFactor?: Pick<CreateInput<'UserTwoFactor'>, 'secret'> &
    Partial<CreateInput<'UserTwoFactor'>>;
};

export const UserFactory = {
  build: (data: UserOverrides = {}): CreateInput<'User'> => {
    // Administrators need 2FA for their role to apply. Pass `twoFactor`
    // (even as `undefined`) to override.
    const twoFactor =
      data.role === 'ADMIN' && !('twoFactor' in data)
        ? { secret: ADMIN_TOTP_SECRET, confirmedAt: new Date() }
        : data.twoFactor;

    return {
      name: faker.person.fullName(),
      email: faker.internet.exampleEmail().toLowerCase(),
      emailVerified: true,
      ...data,
      twoFactor:
        twoFactor &&
        ((relation) =>
          relation.create({
            ...twoFactor,
            secret: encryptTotpSecret(
              twoFactor.secret,
              process.env.TOTP_RECOVERY_CODE_SECRET ?? '',
            ),
          })),
      password: bcrypt.hashSync(data.password ?? 'password', 8),
    };
  },

  create: async (data: UserOverrides = {}) => {
    return models().User.create(UserFactory.build(data));
  },
};
