import { describe, expect, it } from 'vitest';
import * as OTPAuth from 'otpauth';
import {
  EventFactory,
  EventManagerFactory,
  UserFactory,
} from '../../../database/factories/index.js';
import type { Prisma } from '#generated/prisma/client.js';
import { request } from '../utils/request.js';
import { generateAccessToken } from './utils/token.js';
import { SoftwareAuthenticator } from './utils/passkey.js';
import prisma from '../utils/prisma.js';

const TOTP_SECRET = new OTPAuth.Secret().base32;

const generateTOTP = () =>
  new OTPAuth.TOTP({
    secret: OTPAuth.Secret.fromBase32(TOTP_SECRET),
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
  }).generate();

const withTotp = {
  twoFactor: { create: { secret: TOTP_SECRET, confirmedAt: new Date() } },
};

const createManager = async (user: Prisma.UserCreateInput | object = {}) => {
  const event = await EventFactory.create();
  const manager = await UserFactory.create({ password: 'password', ...user });
  await EventManagerFactory.create({
    event: { connect: { id: event.id } },
    user: { connect: { id: manager.id } },
    role: 'DIRECTOR',
  });

  return { event, manager };
};

const addPasskey = async (userId: string) => {
  const authenticator = new SoftwareAuthenticator();
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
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

const listRooms = (eventId: string, accessToken: string) =>
  request()
    .get(`/api/v1/events/${eventId}/rooms`)
    .auth(accessToken, { type: 'bearer' });

const sessionsOf = (userId: string) =>
  prisma.session.findMany({ where: { userId } });

describe('second factor', () => {
  describe('sign-in', () => {
    it('should mark a password-only session as without a second factor', async () => {
      const user = await UserFactory.create({ password: 'password' });

      await request()
        .post('/api/v1/auth/login')
        .send({ email: user.email, password: 'password', remember: false })
        .expect(200);

      const [session] = await sessionsOf(user.id);
      expect(session?.secondFactor).toBe(false);
    });

    it('should mark a session that passed the authenticator code', async () => {
      const user = await UserFactory.create({
        password: 'password',
        ...withTotp,
      });

      const { body } = await request()
        .post('/api/v1/auth/login')
        .send({ email: user.email, password: 'password', remember: false })
        .expect(403);

      await request()
        .post('/api/v1/auth/verify-otp')
        .send({ token: body.token, otp: generateTOTP(), remember: false })
        .expect(200);

      const [session] = await sessionsOf(user.id);
      expect(session?.secondFactor).toBe(true);
    });
  });

  describe('access', () => {
    it('should ask a user without a second factor to set one up', async () => {
      const { event, manager } = await createManager();
      const accessToken = await generateAccessToken(manager, {
        secondFactor: false,
      });

      const { body } = await listRooms(event.id, accessToken).expect(403);
      expect(body.errorCode).toBe('SECOND_FACTOR_SETUP_REQUIRED');

      await request()
        .get('/api/v1/profile/events')
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('should leave the account open to set one up', async () => {
      const user = await UserFactory.create();
      const accessToken = await generateAccessToken(user, {
        secondFactor: false,
      });

      await request()
        .get('/api/v1/profile')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
      await request()
        .get('/api/v1/passkeys')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
    });

    it('should ask a manager with a passkey to confirm with it', async () => {
      const { event, manager } = await createManager();
      await addPasskey(manager.id);
      const accessToken = await generateAccessToken(manager, {
        secondFactor: false,
      });

      const { body } = await listRooms(event.id, accessToken).expect(403);

      expect(body.errorCode).toBe('SECOND_FACTOR_REQUIRED');
    });

    it('should let the session in after confirming with the second factor', async () => {
      const { event, manager } = await createManager(withTotp);
      const accessToken = await generateAccessToken(manager, {
        secondFactor: false,
      });
      await listRooms(event.id, accessToken).expect(403);

      await request()
        .post('/api/v1/auth/confirm')
        .auth(accessToken, { type: 'bearer' })
        .send({ password: 'password', otp: generateTOTP() })
        .expect(204);

      await listRooms(event.id, accessToken).expect(200);
    });
  });

  describe('confirmation', () => {
    it('should refuse a password alone from a user with passkeys', async () => {
      const user = await UserFactory.create({ password: 'password' });
      await addPasskey(user.id);
      const accessToken = await generateAccessToken(user, {
        secondFactor: false,
      });

      const { body } = await request()
        .post('/api/v1/auth/confirm')
        .auth(accessToken, { type: 'bearer' })
        .send({ password: 'password' })
        .expect(400);

      expect(body.errorCode).toBe('PASSKEY_REQUIRED');
    });

    it('should keep account settings closed to a password alone from a user with a passkey', async () => {
      const user = await UserFactory.create({ password: 'password' });
      await addPasskey(user.id);
      const accessToken = await generateAccessToken(user, {
        secondFactor: false,
      });
      await generateAccessToken(user);
      const before = (await sessionsOf(user.id)).map((s) => s.id);

      await request()
        .get('/api/v1/profile')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
      const { body } = await request()
        .delete('/api/v1/sessions')
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
      await request()
        .post('/api/v1/passkeys/registration/options')
        .auth(accessToken, { type: 'bearer' })
        .expect(403);

      expect(body.errorCode).toBe('SECOND_FACTOR_REQUIRED');
      const after = (await sessionsOf(user.id)).map((s) => s.id);
      expect(after).toStrictEqual(before);
    });
  });

  it('should mark the session once the first second factor is set up', async () => {
    const user = await UserFactory.create({ password: 'password' });
    const accessToken = await generateAccessToken(user, {
      secondFactor: false,
    });
    const authenticator = new SoftwareAuthenticator();

    const { body: options } = await request()
      .post('/api/v1/passkeys/registration/options')
      .auth(accessToken, { type: 'bearer' })
      .expect(200);
    await request()
      .post('/api/v1/passkeys/registration/verify')
      .auth(accessToken, { type: 'bearer' })
      .send({
        response: authenticator.register({
          challenge: options.data.challenge,
        }),
        name: 'Laptop',
      })
      .expect(201);

    const [session] = await sessionsOf(user.id);
    expect(session?.secondFactor).toBe(true);
  });
});
