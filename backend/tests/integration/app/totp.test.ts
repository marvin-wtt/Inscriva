import { describe, expect, it } from 'vitest';
import * as OTPAuth from 'otpauth';
import { UserFactory } from '../../../prisma/factories/index.js';
import { request } from '../utils/request.js';
import {
  generateAccessToken,
  generateStaleAccessToken,
} from './utils/token.js';
import { hashRecoveryCode } from './utils/recoveryCode.js';
import prisma from '../utils/prisma.js';
import { decryptTotpSecret } from '#app/totp/totp.secret';

describe('/api/v1/totp/', () => {
  const TOTP_SECRET = new OTPAuth.Secret().base32;

  const generateTOTP = () => {
    const totp = new OTPAuth.TOTP({
      secret: OTPAuth.Secret.fromBase32(TOTP_SECRET),
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
    });

    return totp.generate();
  };

  const createTwoFactorUser = (confirmed = true) => {
    return UserFactory.create({
      password: 'password',
      twoFactor: {
        create: {
          secret: TOTP_SECRET,
          confirmedAt: confirmed ? new Date() : null,
        },
      },
    });
  };

  describe('POST /api/v1/totp/setup', () => {
    it('should respond with a `200` status code', async () => {
      const user = await UserFactory.create({
        password: 'password',
      });
      const accessToken = await generateAccessToken(user);

      const { body } = await request()
        .post('/api/v1/totp/setup')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data).toEqual({
        url: expect.any(String),
        secret: expect.any(String),
      });

      const dbTwoFactor = await prisma.userTwoFactor.findUnique({
        where: { userId: user.id },
      });

      // Setup is pending until the user confirms with a valid code
      expect(dbTwoFactor?.confirmedAt).toBeNull();
      // Stored encrypted, never as the seed itself
      expect(dbTwoFactor?.secret).not.toContain(body.data.secret);
      expect(
        decryptTotpSecret(
          dbTwoFactor!.secret,
          process.env.TOTP_RECOVERY_CODE_SECRET!,
        ),
      ).toBe(body.data.secret);
    });

    it('should require a recent sign-in or confirmation', async () => {
      const user = await UserFactory.create();
      const accessToken = await generateStaleAccessToken(user);

      const { body } = await request()
        .post('/api/v1/totp/setup')
        .auth(accessToken, { type: 'bearer' })
        .expect(403);

      expect(body.errorCode).toBe('RECENT_AUTH_REQUIRED');
    });

    it('should respond with a `400` status code when 2fa is already enabled', async () => {
      const user = await createTwoFactorUser();
      const accessToken = await generateAccessToken(user);

      await request()
        .post('/api/v1/totp/setup')
        .auth(accessToken, { type: 'bearer' })
        .expect(400);
    });

    it('should respond with a `401` status code when unauthenticated', async () => {
      await request().post('/api/v1/totp/setup').expect(401);
    });
  });

  describe('POST /api/v1/totp/enable', () => {
    it('should respond with a `204` status code', async () => {
      const user = await createTwoFactorUser(false);
      const accessToken = await generateAccessToken(user);

      await request()
        .post('/api/v1/totp/enable')
        .auth(accessToken, { type: 'bearer' })
        .send({
          otp: generateTOTP(),
        })
        .expect(204);

      const dbTwoFactor = await prisma.userTwoFactor.findUnique({
        where: { userId: user.id },
      });
      expect(dbTwoFactor?.confirmedAt).not.toBeNull();
    });

    it('should respond with a `400` status code when otp is invalid', async () => {
      const user = await createTwoFactorUser(false);
      const accessToken = await generateAccessToken(user);

      await request()
        .post('/api/v1/totp/enable')
        .auth(accessToken, { type: 'bearer' })
        .send({
          otp: '123456',
        })
        .expect(400);
    });

    it('should respond with a `400` status code when secret is missing', async () => {
      const user = await UserFactory.create();
      const accessToken = await generateAccessToken(user);

      await request()
        .post('/api/v1/totp/enable')
        .auth(accessToken, { type: 'bearer' })
        .send({
          otp: '123546',
        })
        .expect(400);
    });

    it('should respond with a `401` status code when unauthenticated', async () => {
      await createTwoFactorUser(false);

      await request()
        .post('/api/v1/totp/enable')
        .send({
          otp: generateTOTP(),
        })
        .expect(401);
    });
  });

  describe('POST /api/v1/totp/disable', () => {
    const addPasskey = (userId: string) =>
      prisma.userPasskey.create({
        data: {
          userId,
          credentialId: 'credential-1',
          publicKey: Buffer.from('key'),
          deviceType: 'multiDevice',
          backedUp: true,
          name: 'Phone',
        },
      });

    it('should respond with a `204` status code', async () => {
      const user = await createTwoFactorUser();
      await addPasskey(user.id);
      await prisma.twoFactorRecoveryCode.create({
        data: { userId: user.id, code: hashRecoveryCode('ABCDE12345') },
      });
      const accessToken = await generateAccessToken(user);

      await request()
        .post('/api/v1/totp/disable')
        .auth(accessToken, { type: 'bearer' })
        .expect(204);

      const dbTwoFactor = await prisma.userTwoFactor.findUnique({
        where: { userId: user.id },
      });
      expect(dbTwoFactor).toBeNull();
      // Disabling 2FA clears any remaining recovery codes.
      const codes = await prisma.twoFactorRecoveryCode.findMany({
        where: { userId: user.id },
      });
      expect(codes).toHaveLength(0);
    });

    it('should refuse to remove the last second factor', async () => {
      const user = await createTwoFactorUser();

      const { body } = await request()
        .post('/api/v1/totp/disable')
        .auth(await generateAccessToken(user), { type: 'bearer' })
        .expect(409);

      expect(body.errorCode).toBe('LAST_SECOND_FACTOR');
      expect(
        await prisma.userTwoFactor.count({ where: { userId: user.id } }),
      ).toBe(1);
    });

    it('should cancel an unconfirmed setup', async () => {
      const user = await createTwoFactorUser(false);

      await request()
        .post('/api/v1/totp/disable')
        .auth(await generateAccessToken(user), { type: 'bearer' })
        .expect(204);
    });

    it('should require a recent sign-in or confirmation', async () => {
      const user = await createTwoFactorUser();
      const accessToken = await generateStaleAccessToken(user);

      await request()
        .post('/api/v1/totp/disable')
        .auth(accessToken, { type: 'bearer' })
        .expect(403);

      const dbTwoFactor = await prisma.userTwoFactor.findUnique({
        where: { userId: user.id },
      });
      expect(dbTwoFactor).not.toBeNull();
    });

    it('should respond with a `401` status code when unauthenticated', async () => {
      await createTwoFactorUser();

      await request().post('/api/v1/totp/disable').expect(401);
    });
  });

  describe('POST /api/v1/totp/recovery-codes', () => {
    it('should generate and persist recovery codes', async () => {
      const user = await createTwoFactorUser();
      const accessToken = await generateAccessToken(user);

      const { body } = await request()
        .post('/api/v1/totp/recovery-codes')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data.codes).toHaveLength(10);
      expect(body.data.codes[0]).toEqual(expect.any(String));

      const stored = await prisma.twoFactorRecoveryCode.findMany({
        where: { userId: user.id },
      });
      expect(stored).toHaveLength(10);
      // Only hashes are stored, never the plaintext code.
      expect(stored.map((c) => c.code)).not.toContain(body.data.codes[0]);
    });

    it('should replace previously generated recovery codes', async () => {
      const user = await createTwoFactorUser();
      const accessToken = await generateAccessToken(user);

      const first = await request()
        .post('/api/v1/totp/recovery-codes')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      const second = await request()
        .post('/api/v1/totp/recovery-codes')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(second.body.data.codes).not.toEqual(first.body.data.codes);

      const stored = await prisma.twoFactorRecoveryCode.findMany({
        where: { userId: user.id },
      });
      expect(stored).toHaveLength(10);
    });

    it('should require a recent sign-in or confirmation', async () => {
      const user = await createTwoFactorUser();
      const accessToken = await generateStaleAccessToken(user);

      await request()
        .post('/api/v1/totp/recovery-codes')
        .auth(accessToken, { type: 'bearer' })
        .expect(403);

      const stored = await prisma.twoFactorRecoveryCode.findMany({
        where: { userId: user.id },
      });
      expect(stored).toHaveLength(0);
    });

    it('should respond with a `400` status code when 2fa is not enabled', async () => {
      const user = await UserFactory.create({
        password: 'password',
      });
      const accessToken = await generateAccessToken(user);

      await request()
        .post('/api/v1/totp/recovery-codes')
        .auth(accessToken, { type: 'bearer' })
        .expect(400);
    });

    it('should respond with a `401` status code when unauthenticated', async () => {
      await request().post('/api/v1/totp/recovery-codes').expect(401);
    });
  });
});
