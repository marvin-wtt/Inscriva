import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import * as OTPAuth from 'otpauth';
import { UserFactory } from '../../../database/factories/index.js';
import { request } from '../utils/request.js';
import prisma from '../utils/prisma.js';
import { generateAccessToken } from './utils/token.js';
import { hashRecoveryCode } from './utils/recoveryCode.js';

const TOTP_SECRET = new OTPAuth.Secret().base32;

const generateTOTP = () =>
  new OTPAuth.TOTP({
    secret: OTPAuth.Secret.fromBase32(TOTP_SECRET),
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
  }).generate();

const login = (email: string, password: string) =>
  request()
    .post('/api/v1/auth/login')
    .send({ email, password, remember: false });

describe('password sign-in throttling', () => {
  const failTimes = async (email: string, times: number) => {
    for (let i = 0; i < times; i++) {
      await login(email, 'wrong-password').expect(400);
    }
  };

  it('should lock password sign-in after repeated failures', async () => {
    const user = await UserFactory.create({ password: 'password' });

    await failTimes(user.email, 5);

    // Even the right password waits until the lock ends
    await login(user.email, 'password').expect(429);
  });

  it('should count the address however it is written', async () => {
    const user = await UserFactory.create({ password: 'password' });

    await failTimes(user.email.toUpperCase(), 5);

    await login(user.email, 'password').expect(429);
  });

  it('should reset the failures after a successful sign-in', async () => {
    const user = await UserFactory.create({ password: 'password' });

    await failTimes(user.email, 4);
    await login(user.email, 'password').expect(200);
    await failTimes(user.email, 4);

    await login(user.email, 'password').expect(200);
  });

  it('should lock an unknown address like an existing one', async () => {
    const email = `nobody-${randomUUID()}@example.com`;

    await failTimes(email, 5);

    const { body } = await login(email, 'password').expect(429);
    expect(body.message).toBe(
      'Too many failed sign-in attempts. Try again later.',
    );
  });
  it('should count guesses sent at once', async () => {
    const user = await UserFactory.create({ password: 'password' });

    const responses = await Promise.all(
      Array.from({ length: 10 }, () => login(user.email, 'wrong-password')),
    );

    const checked = responses.filter((response) => response.status === 400);
    expect(checked.length).toBeLessThanOrEqual(5);
  });

  it('should share the limit with confirming the password', async () => {
    const user = await UserFactory.create({ password: 'password' });
    const accessToken = await generateAccessToken(user);

    for (let i = 0; i < 5; i++) {
      await request()
        .post('/api/v1/auth/confirm')
        .auth(accessToken, { type: 'bearer' })
        .send({ password: 'wrong-password' })
        .expect(400);
    }

    await login(user.email, 'password').expect(429);
  });
});

describe('unverified email', () => {
  it('should not let an authenticator code sign in an unverified address', async () => {
    const user = await UserFactory.create({
      password: 'password',
      emailVerified: false,
      twoFactor: {
        create: { secret: TOTP_SECRET, confirmedAt: new Date() },
      },
    });

    const { body: step } = await login(user.email, 'password').expect(403);
    const { body } = await request()
      .post('/api/v1/auth/verify-otp')
      .send({ token: step.token, otp: generateTOTP(), remember: false })
      .expect(403);

    expect(body).toHaveProperty('partialAuthType', 'EMAIL_NOT_VERIFIED');
  });

  it('should end the sessions of an address that is no longer verified', async () => {
    const user = await UserFactory.create();
    const accessToken = await generateAccessToken(user);
    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: false },
    });

    await request()
      .get('/api/v1/profile')
      .auth(accessToken, { type: 'bearer' })
      .expect(401);
  });
});

describe('TOTP replay', () => {
  it('should accept each sign-in step only once', async () => {
    const user = await UserFactory.create({
      password: 'password',
      twoFactor: {
        create: { secret: TOTP_SECRET, confirmedAt: new Date() },
      },
    });
    await prisma.twoFactorRecoveryCode.create({
      data: { userId: user.id, code: hashRecoveryCode('ABCDE12345') },
    });

    const { body: step } = await login(user.email, 'password').expect(403);
    await request()
      .post('/api/v1/auth/verify-otp')
      .send({ token: step.token, otp: generateTOTP(), remember: false })
      .expect(200);

    await request()
      .post('/api/v1/auth/verify-otp')
      .send({ token: step.token, otp: 'ABCDE12345', remember: false })
      .expect(400);
  });

  it('should accept each code only once', async () => {
    const user = await UserFactory.create({
      password: 'password',
      twoFactor: {
        create: { secret: TOTP_SECRET, confirmedAt: new Date() },
      },
    });
    const otp = generateTOTP();

    const { body: first } = await login(user.email, 'password').expect(403);
    await request()
      .post('/api/v1/auth/verify-otp')
      .send({ token: first.token, otp, remember: false })
      .expect(200);

    const { body: second } = await login(user.email, 'password').expect(403);
    await request()
      .post('/api/v1/auth/verify-otp')
      .send({ token: second.token, otp, remember: false })
      .expect(400);
  });
});
