import { describe, expect, it } from 'vitest';
import * as OTPAuth from 'otpauth';
import { UserFactory } from '../../../database/factories/index.js';
import type { User } from '#generated/prisma/client.js';
import { request } from '../utils/request.js';
import {
  generateAccessToken,
  generateStaleAccessToken,
} from './utils/token.js';
import { SoftwareAuthenticator } from './utils/passkey.js';
import { hashRecoveryCode } from './utils/recoveryCode.js';
import prisma from '../utils/prisma.js';

const TOTP_SECRET = new OTPAuth.Secret().base32;

const generateTOTP = () =>
  new OTPAuth.TOTP({
    secret: OTPAuth.Secret.fromBase32(TOTP_SECRET),
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
  }).generate();

const createTwoFactorUser = () =>
  UserFactory.create({
    password: 'password',
    twoFactor: {
      create: { secret: TOTP_SECRET, confirmedAt: new Date() },
    },
  });

const registerPasskey = async (user: User) => {
  const authenticator = new SoftwareAuthenticator();
  const accessToken = await generateAccessToken(user);
  const { body: options } = await request()
    .post('/api/v1/passkeys/registration/options')
    .auth(accessToken, { type: 'bearer' })
    .expect(200);

  await request()
    .post('/api/v1/passkeys/registration/verify')
    .auth(accessToken, { type: 'bearer' })
    .send({
      response: authenticator.register({ challenge: options.data.challenge }),
      name: 'Laptop',
    })
    .expect(201);

  return authenticator;
};

const confirm = (accessToken: string, body: object) =>
  request()
    .post('/api/v1/auth/confirm')
    .auth(accessToken, { type: 'bearer' })
    .send(body);

const requestConfirmOptions = (accessToken: string) =>
  request()
    .post('/api/v1/auth/confirm/options')
    .auth(accessToken, { type: 'bearer' });

// Any action behind recentAuth(); setting up 2FA changes nothing yet
const sensitiveAction = (accessToken: string) =>
  request().post('/api/v1/totp/setup').auth(accessToken, { type: 'bearer' });

describe('POST /api/v1/auth/confirm', () => {
  describe('with a password', () => {
    it('should allow sensitive actions again', async () => {
      const user = await UserFactory.create({ password: 'password' });
      const accessToken = await generateStaleAccessToken(user);
      await sensitiveAction(accessToken).expect(403);

      await confirm(accessToken, { password: 'password' }).expect(204);

      await sensitiveAction(accessToken).expect(200);
    });

    it('should respond with a `400` status code when the password is wrong', async () => {
      const user = await UserFactory.create({ password: 'password' });
      const accessToken = await generateStaleAccessToken(user);

      await confirm(accessToken, { password: 'wrong' }).expect(400);

      await sensitiveAction(accessToken).expect(403);
    });

    it('should only confirm the session that asked', async () => {
      const user = await UserFactory.create({ password: 'password' });
      const accessToken = await generateStaleAccessToken(user);
      const otherDevice = await generateStaleAccessToken(user);

      await confirm(accessToken, { password: 'password' }).expect(204);

      await sensitiveAction(otherDevice).expect(403);
    });

    it('should require the second factor when two-factor is enabled', async () => {
      const user = await createTwoFactorUser();
      const accessToken = await generateStaleAccessToken(user);

      await confirm(accessToken, { password: 'password' }).expect(400);
      await confirm(accessToken, {
        password: 'password',
        otp: '000000',
      }).expect(400);
      await confirm(accessToken, {
        password: 'password',
        otp: generateTOTP(),
      }).expect(204);
    });

    it('should accept a recovery code as the second factor', async () => {
      const user = await createTwoFactorUser();
      await prisma.twoFactorRecoveryCode.create({
        data: { userId: user.id, code: hashRecoveryCode('ABCDE12345') },
      });
      const accessToken = await generateStaleAccessToken(user);

      await confirm(accessToken, {
        password: 'password',
        otp: 'ABCDE-12345',
      }).expect(204);
    });
  });

  describe('with a passkey', () => {
    it('should offer only the user’s own passkeys', async () => {
      const user = await UserFactory.create();
      const authenticator = await registerPasskey(user);
      await registerPasskey(await UserFactory.create());

      const { body } = await requestConfirmOptions(
        await generateAccessToken(user),
      ).expect(200);

      expect(body.data.allowCredentials).toEqual([
        expect.objectContaining({ id: authenticator.id }),
      ]);
    });

    it('should respond with a `404` status code without passkeys', async () => {
      const user = await UserFactory.create();

      await requestConfirmOptions(await generateAccessToken(user)).expect(404);
    });

    it('should stand in for both factors', async () => {
      const user = await createTwoFactorUser();
      const authenticator = await registerPasskey(user);
      const accessToken = await generateStaleAccessToken(user);
      const { body } = await requestConfirmOptions(accessToken).expect(200);

      await confirm(accessToken, {
        response: authenticator.authenticate({
          challenge: body.data.challenge,
        }),
      }).expect(204);

      await sensitiveAction(accessToken).expect(400); // 2FA already on
    });

    it('should refuse a password alone', async () => {
      const user = await UserFactory.create({ password: 'password' });
      await registerPasskey(user);

      const { body } = await confirm(await generateStaleAccessToken(user), {
        password: 'password',
      }).expect(400);

      expect(body.errorCode).toBe('PASSKEY_REQUIRED');
    });

    it('should accept a password and a recovery code in its place', async () => {
      const user = await UserFactory.create({ password: 'password' });
      await registerPasskey(user);
      await prisma.twoFactorRecoveryCode.create({
        data: { userId: user.id, code: hashRecoveryCode('ABCDE12345') },
      });
      const accessToken = await generateStaleAccessToken(user);

      await confirm(accessToken, {
        password: 'password',
        otp: 'ABCDE-12345',
      }).expect(204);
      await confirm(accessToken, {
        password: 'password',
        otp: 'ABCDE-12345',
      }).expect(400);
    });

    it("should respond with a `401` status code for another user's passkey", async () => {
      const user = await UserFactory.create();
      await registerPasskey(user);
      const other = await registerPasskey(await UserFactory.create());
      const accessToken = await generateStaleAccessToken(user);
      const { body } = await requestConfirmOptions(accessToken).expect(200);

      await confirm(accessToken, {
        response: other.authenticate({ challenge: body.data.challenge }),
      }).expect(401);
    });

    it('should respond with a `401` status code for a sign-in challenge', async () => {
      const user = await UserFactory.create();
      const authenticator = await registerPasskey(user);
      const accessToken = await generateStaleAccessToken(user);
      const { body } = await request()
        .post('/api/v1/auth/passkey/options')
        .expect(200);

      await confirm(accessToken, {
        response: authenticator.authenticate({
          challenge: body.data.challenge,
        }),
      }).expect(401);
    });

    it('should respond with a `401` status code when the challenge is reused', async () => {
      const user = await UserFactory.create();
      const authenticator = await registerPasskey(user);
      const accessToken = await generateStaleAccessToken(user);
      const { body } = await requestConfirmOptions(accessToken).expect(200);
      const response = authenticator.authenticate({
        challenge: body.data.challenge,
      });

      await confirm(accessToken, { response }).expect(204);
      await confirm(accessToken, { response }).expect(401);
    });
  });

  it('should respond with a `401` status code when unauthenticated', async () => {
    await request()
      .post('/api/v1/auth/confirm')
      .send({ password: 'password' })
      .expect(401);
  });
});
