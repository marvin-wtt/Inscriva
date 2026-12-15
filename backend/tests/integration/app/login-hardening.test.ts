import { describe, expect, it } from 'vitest';
import * as OTPAuth from 'otpauth';
import { UserFactory } from '../../../prisma/factories/index.js';
import { request } from '../utils/request.js';
import prisma from '../utils/prisma.js';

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
  it('should lock password sign-in after repeated failures', async () => {
    const user = await UserFactory.create({ password: 'password' });

    for (let i = 0; i < 5; i++) {
      await login(user.email, 'wrong-password').expect(400);
    }

    // Even the right password waits until the lock ends
    await login(user.email, 'password').expect(429);
  });

  it('should reset the failures after a successful sign-in', async () => {
    const user = await UserFactory.create({ password: 'password' });

    for (let i = 0; i < 4; i++) {
      await login(user.email, 'wrong-password').expect(400);
    }
    await login(user.email, 'password').expect(200);

    const updated = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(updated.failedLoginAttempts).toBe(0);
  });

  it('should answer an unknown email like a wrong password', async () => {
    await login('nobody@example.com', 'password').expect(400);
  });
});

describe('TOTP replay', () => {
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
