import { describe, expect, it } from 'vitest';
import {
  TokenFactory,
  UserFactory,
} from '../../../database/factories/index.js';
import { models } from '#core/database/orm.client';
import moment from 'moment';
import { resolve } from '#core/ioc/container';
import { TokenService } from '#app/token/token.service';

describe('token cleanup', () => {
  describe('purgeExpiredTokens', () => {
    it('should delete tokens that are expired', async () => {
      const validToken = await TokenFactory.create({
        userId: (await UserFactory.create()).id,
        expiresAt: moment().add('1', 'day').toDate(),
      });
      const expiredToken = await TokenFactory.create({
        userId: (await UserFactory.create()).id,
        expiresAt: moment().subtract('1', 'day').toDate(),
      });

      await resolve(TokenService).purgeExpiredTokens();

      expect(
        await models().Token.where({ id: validToken.id }).first(),
      ).toBeDefined();
      expect(
        await models().Token.where({ id: expiredToken.id }).first(),
      ).toBeNull();
    });
  });
});
