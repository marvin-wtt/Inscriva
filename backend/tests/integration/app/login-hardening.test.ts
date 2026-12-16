import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import * as OTPAuth from 'otpauth';
import { UserFactory } from '../../../prisma/factories/index.js';
import { request } from '../utils/request.js';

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
