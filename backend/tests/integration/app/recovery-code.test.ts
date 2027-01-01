import { describe, expect, it } from 'vitest';
import { UserFactory } from '../../../database/factories/index.js';
import { request } from '../utils/request.js';
import {
  generateAccessToken,
  generateStaleAccessToken,
} from './utils/token.js';
import { models } from '#core/database/orm.client';
import { countRows } from '../../../database/count-rows';
import { expectEmailCount, expectEmailTo } from '../utils/mail.js';

const createTwoFactorUser = () =>
  UserFactory.create({
    password: 'password',
    twoFactor: { secret: 'JBSWY3DPEHPK3PXP', confirmedAt: new Date() },
  });

const addPasskey = (userId: string) =>
  models().UserPasskey.create({
    userId,
    credentialId: `credential-${userId}`,
    publicKey: Buffer.from('key'),
    deviceType: 'multiDevice',
    backedUp: true,
    name: 'Phone',
  });

describe('/api/v1/recovery-codes', () => {
  describe('POST /api/v1/recovery-codes', () => {
    it('should generate codes for a user with only a passkey', async () => {
      const user = await UserFactory.create({ password: 'password' });
      await addPasskey(user.id);

      const { body } = await request()
        .post('/api/v1/recovery-codes')
        .auth(await generateAccessToken(user), { type: 'bearer' })
        .expect(200);

      expect(body.data.codes).toHaveLength(10);
    });

    it('should generate and persist recovery codes', async () => {
      const user = await createTwoFactorUser();
      const accessToken = await generateAccessToken(user);

      const { body } = await request()
        .post('/api/v1/recovery-codes')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data.codes).toHaveLength(10);
      expect(body.data.codes[0]).toEqual(expect.any(String));

      const stored = await models()
        .TwoFactorRecoveryCode.where({ userId: user.id })
        .all();
      expect(stored).toHaveLength(10);
      // Only hashes are stored, never the plaintext code.
      expect(stored.map((c) => c.code)).not.toContain(body.data.codes[0]);
    });

    it('should replace previously generated recovery codes', async () => {
      const user = await createTwoFactorUser();
      const accessToken = await generateAccessToken(user);

      const first = await request()
        .post('/api/v1/recovery-codes')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      const second = await request()
        .post('/api/v1/recovery-codes')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(second.body.data.codes).not.toEqual(first.body.data.codes);

      const stored = await models()
        .TwoFactorRecoveryCode.where({ userId: user.id })
        .all();
      expect(stored).toHaveLength(10);
    });

    it('should send a notice only when codes are replaced', async () => {
      const user = await createTwoFactorUser();
      const accessToken = await generateAccessToken(user);

      await request()
        .post('/api/v1/recovery-codes')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
      expectEmailCount(0);

      // Used codes count as codes the user had
      await models()
        .TwoFactorRecoveryCode.where({ userId: user.id })
        .updateAndCount({ usedAt: new Date() });

      await request()
        .post('/api/v1/recovery-codes')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
      expectEmailTo(user.email);
    });

    it('should require a recent sign-in or confirmation', async () => {
      const user = await createTwoFactorUser();
      const accessToken = await generateStaleAccessToken(user);

      await request()
        .post('/api/v1/recovery-codes')
        .auth(accessToken, { type: 'bearer' })
        .expect(403);

      const stored = await models()
        .TwoFactorRecoveryCode.where({ userId: user.id })
        .all();
      expect(stored).toHaveLength(0);
    });

    it('should respond with a `400` status code without a second factor', async () => {
      const user = await UserFactory.create({
        password: 'password',
      });
      const accessToken = await generateAccessToken(user);

      await request()
        .post('/api/v1/recovery-codes')
        .auth(accessToken, { type: 'bearer' })
        .expect(400);
    });

    it('should respond with a `401` status code when unauthenticated', async () => {
      await request().post('/api/v1/recovery-codes').expect(401);
    });
  });

  describe('removing a second factor', () => {
    const generateCodes = async (accessToken: string) => {
      await request()
        .post('/api/v1/recovery-codes')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
    };

    it('should keep the codes while another factor remains', async () => {
      const user = await createTwoFactorUser();
      await addPasskey(user.id);
      const accessToken = await generateAccessToken(user);
      await generateCodes(accessToken);

      await request()
        .post('/api/v1/totp/disable')
        .auth(accessToken, { type: 'bearer' })
        .expect(204);

      expect(
        await countRows(
          models().TwoFactorRecoveryCode.where({ userId: user.id }),
        ),
      ).toBe(10);
    });

    it('should discard the codes with the last factor', async () => {
      const user = await UserFactory.create({ password: 'password' });
      const passkey = await addPasskey(user.id);
      const accessToken = await generateAccessToken(user);
      await generateCodes(accessToken);

      await request()
        .delete(`/api/v1/passkeys/${passkey.id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(204);

      expect(
        await countRows(
          models().TwoFactorRecoveryCode.where({ userId: user.id }),
        ),
      ).toBe(0);
    });
  });
});
