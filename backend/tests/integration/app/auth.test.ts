import { PASSWORD_TOO_COMMON } from '@inscriva/common/domain/password';
import { beforeEach, describe, expect, it } from 'vitest';
import argon2 from 'argon2';
import prisma from '../utils/prisma.js';
import { TokenType, User } from '#generated/prisma/client.js';
import {
  EventFactory,
  UserFactory,
  TokenFactory,
  EventManagerFactory,
  InvitationFactory,
} from '../../../database/factories/index.js';
import {
  generateAccessToken,
  generateOTPToken,
  generateSendVerifyEmailToken,
  createEmailToken,
  hashSessionToken,
  findStoredToken,
} from './utils/token.js';
import { request } from '../utils/request.js';
import { hashRecoveryCode } from './utils/recoveryCode.js';
import { randomUUID } from 'node:crypto';
import { fetchCsrf } from '../utils/csrf.js';
import * as OTPAuth from 'otpauth';
import { expectEmailCount, expectEmailTo } from '../utils/mail.js';
import { wait } from '../utils/wait.js';

// `__Host-auth` over HTTPS, `auth` over plain HTTP as in the tests
const SESSION_COOKIE = /^(__Host-)?auth=/;

const sessionCookie = (setCookie: unknown): string | undefined =>
  (setCookie as string[] | undefined)?.find((cookie) =>
    SESSION_COOKIE.test(cookie),
  );

describe('/api/v1/auth', async () => {
  describe('POST /api/v1/auth/register', () => {
    it('should respond with a `201` status code when provided with details', async () => {
      await request()
        .post('/api/v1/auth/register')
        .send({
          name: 'testuser',
          email: 'test@email.net',
          password: 'Lantern-Harbor-41',
        })
        .expect(201);
    });

    it('should refuse a commonly used password', async () => {
      const { body } = await request()
        .post('/api/v1/auth/register')
        .send({
          name: 'testuser',
          email: 'test@email.net',
          password: 'Password1',
        })
        .expect(400);

      expect(body.errorCode).toBe(PASSWORD_TOO_COMMON);
      expect(await prisma.user.count()).toBe(0);
    });

    it('should respond with the user profile when successful', async () => {
      const { body } = await request()
        .post('/api/v1/auth/register')
        .send({
          name: 'testuser',
          email: 'test@email.net',
          password: 'Lantern-Harbor-41',
        })
        .expect(201);

      const newUser = await prisma.user.findFirst();

      expect(newUser).not.toBeNull();
      expect(body).toStrictEqual({
        email: 'test@email.net',
        name: 'testuser',
        locale: expect.anything(),
      });
    });

    it('should keep invitations pending until the email is verified', async () => {
      const pending = await EventManagerFactory.create({
        event: { create: EventFactory.build() },
        invitation: {
          create: InvitationFactory.build({ email: 'test@email.net' }),
        },
      });

      await request()
        .post('/api/v1/auth/register')
        .send({
          name: 'testuser',
          email: 'test@email.net',
          password: 'Lantern-Harbor-41',
        })
        .expect(201);

      const manager = await prisma.eventManager.findUniqueOrThrow({
        where: { id: pending.id },
      });
      expect(manager.userId).toBeNull();
      expect(manager.invitationId).not.toBeNull();
    });

    it('should set the role to "USER"', async () => {
      await request()
        .post('/api/v1/auth/register')
        .send({
          name: 'testuser',
          email: 'test@email.net',
          password: 'Lantern-Harbor-41',
        })
        .expect(201);

      const user = await prisma.user.findFirst({
        where: {
          email: 'test@email.net',
        },
      });

      expect(user?.role).toBe('USER');
    });

    it('should respond with a `400` status code if an invalid email body is provided', async () => {
      await request()
        .post('/api/v1/auth/register')
        .send({
          name: 'testuser',
          email: 'test(at)email.net',
          password: 'Lantern-Harbor-41',
        })
        .expect(400);

      const userCount = await prisma.user.count();
      expect(userCount).toBe(0);
    });

    it('should respond with a `400` status code if an invalid password is provided', async () => {
      await request()
        .post('/api/v1/auth/register')
        .send({
          name: 'testuser',
          email: 'test@email.net',
          password: 'invalid',
        })
        .expect(400);

      const userCount = await prisma.user.count();

      expect(userCount).toBe(0);
    });

    it('should answer as for a new account and mail the owner if the email is already used', async () => {
      await UserFactory.create({
        email: 'test@email.net',
        name: 'test',
        password: '',
      });

      const { body } = await request()
        .post('/api/v1/auth/register')
        .send({
          name: 'testuser',
          email: 'test@email.net',
          password: 'Lantern-Harbor-41',
        })
        .expect(201);

      expect(body).toMatchObject({ name: 'testuser', email: 'test@email.net' });
      expect(await prisma.user.count()).toBe(1);
      expectEmailTo('test@email.net', 'test');
    });

    it('should mail the owner of a taken address at most five times an hour', async () => {
      await UserFactory.create({
        email: 'test@email.net',
        name: 'test',
        password: '',
      });
      const register = () =>
        request()
          .post('/api/v1/auth/register')
          .send({
            name: 'testuser',
            email: 'test@email.net',
            password: 'Lantern-Harbor-41',
          })
          .expect(201);

      for (let i = 0; i < 6; i++) {
        await register();
      }

      expectEmailCount(5);
    });

    it('should refuse a password built from the name or email address', async () => {
      await request()
        .post('/api/v1/auth/register')
        .send({
          name: 'Marlene Smith',
          email: 'marlene@email.net',
          password: 'marlene-2026',
        })
        .expect(400);
    });

    it('should ignore the role in request body if set', async () => {
      await request()
        .post('/api/v1/auth/register')
        .send({
          name: 'testuser',
          email: 'test@email.net',
          password: 'Lantern-Harbor-41',
          role: 'ADMIN',
        })
        .expect(201);

      const user = await prisma.user.findFirst({
        where: {
          email: 'test@email.net',
        },
      });

      expect(user?.role).toBe('USER');
    });

    it('should encode the user password', async () => {
      const data = {
        name: 'testuser',
        email: 'test@email.net',
        password: 'Lantern-Harbor-41',
      };

      await request().post('/api/v1/auth/register').send(data).expect(201);

      const user = await prisma.user.findUniqueOrThrow({
        where: { email: data.email },
      });

      expect(user).toBeDefined();
      expect(await argon2.verify(user.password, data.password)).toBeTruthy();
    });

    it('should set USER role as default', async () => {
      await request()
        .post('/api/v1/auth/register')
        .send({
          name: 'testuser',
          email: 'test@email.net',
          password: 'Lantern-Harbor-41',
        })
        .expect(201);

      const user = (await prisma.user.findFirst()) as User;

      expect(user.role).toEqual('USER');
    });

    it('should store user preferred locale when successful', async () => {
      const data = {
        name: 'testuser',
        email: 'test@email.net',
        password: 'Lantern-Harbor-41',
      };

      const { body } = await request()
        .post('/api/v1/auth/register')
        .set('Accept-Language', 'fr-CH, fr;q=0.9, en;q=0.8, de;q=0.7, *;q=0.5')
        .send(data)
        .expect(201);

      expect(body).toHaveProperty('locale', 'fr-CH');
    });

    it('should use en-GB as default locale', async () => {
      const data = {
        name: 'testuser',
        email: 'test@email.net',
        password: 'Lantern-Harbor-41',
      };

      const { body } = await request()
        .post('/api/v1/auth/register')
        .send(data)
        .expect(201);

      expect(body).toHaveProperty('locale', 'en-GB');
    });

    it('should send verify email notification to the user', async () => {
      const data = {
        name: 'testuser',
        email: 'test@email.net',
        password: 'Lantern-Harbor-41',
      };

      await request().post('/api/v1/auth/register').send(data).expect(201);

      expectEmailTo('test@email.net', 'testuser');
    });
  });

  describe('POST /api/v1/auth/login', () => {
    const createUser = async () => {
      return UserFactory.create({
        name: 'testuser',
        email: 'test@email.net',
        password: 'password',
      });
    };

    it('should respond with a `200` status code when provided valid credentials', async () => {
      await createUser();

      await request()
        .post('/api/v1/auth/login')
        .send({
          email: 'test@email.net',
          password: 'password',
        })
        .expect(200);
    });

    it('should respond with a `200` status code when provided valid credentials and remember', async () => {
      await createUser();

      await request()
        .post('/api/v1/auth/login')
        .send({
          email: 'test@email.net',
          password: 'password',
          remember: true,
        })
        .expect(200);
    });

    it('should respond with the user details when successful', async () => {
      await createUser();

      const { body } = await request()
        .post('/api/v1/auth/login')
        .send({
          email: 'test@email.net',
          password: 'password',
        })
        .expect(200);

      expect(body).toHaveProperty('profile.email', 'test@email.net');
      expect(body).toHaveProperty('profile.name', 'testuser');
    });

    it('should respond with a session token for clients without cookies', async () => {
      await createUser();

      const { body } = await request()
        .post('/api/v1/auth/login')
        .send({
          email: 'test@email.net',
          password: 'password',
        })
        .expect(200);

      expect(body).toHaveProperty('tokens.access.token');
      expect(body).toHaveProperty('tokens.access.expires');

      await request()
        .get('/api/v1/profile')
        .auth(body.tokens.access.token, { type: 'bearer' })
        .expect(200);
    });

    it('should store only a hash of the session token', async () => {
      await createUser();

      const { body } = await request()
        .post('/api/v1/auth/login')
        .send({
          email: 'test@email.net',
          password: 'password',
          remember: true,
        })
        .expect(200);

      const session = await prisma.session.findFirstOrThrow();
      expect(session.tokenHash).toBe(
        hashSessionToken(body.tokens.access.token),
      );
      expect(session.remember).toBe(true);
    });

    it('should set the session cookie for the web client instead of returning the token', async () => {
      await createUser();
      const { token: csrfToken, cookies: csrfCookies } = await fetchCsrf();

      const { headers, body } = await request()
        .post('/api/v1/auth/login')
        .set('X-Client-Type', 'web')
        .set('Cookie', csrfCookies)
        .set('x-csrf-token', csrfToken)
        .send({
          email: 'test@email.net',
          password: 'password',
        })
        .expect(200);

      expect(body).not.toHaveProperty('tokens');
      expect(headers['set-cookie']).toContainEqual(
        expect.stringMatching(SESSION_COOKIE),
      );
    });

    it('should keep the session cookie for the browser session only without remember', async () => {
      await createUser();
      const { token: csrfToken, cookies: csrfCookies } = await fetchCsrf();

      const { headers } = await request()
        .post('/api/v1/auth/login')
        .set('X-Client-Type', 'web')
        .set('Cookie', csrfCookies)
        .set('x-csrf-token', csrfToken)
        .send({
          email: 'test@email.net',
          password: 'password',
        })
        .expect(200);

      const cookie = sessionCookie(headers['set-cookie']);
      expect(cookie).toBeDefined();
      expect(cookie).not.toMatch(/Expires=/);
    });

    it('should keep the session cookie across browser restarts with remember', async () => {
      await createUser();
      const { token: csrfToken, cookies: csrfCookies } = await fetchCsrf();

      const { headers } = await request()
        .post('/api/v1/auth/login')
        .set('X-Client-Type', 'web')
        .set('Cookie', csrfCookies)
        .set('x-csrf-token', csrfToken)
        .send({
          email: 'test@email.net',
          password: 'password',
          remember: true,
        })
        .expect(200);

      expect(sessionCookie(headers['set-cookie'])).toMatch(/Expires=/);
    });

    it('should update user last seen time', async () => {
      const { id } = await createUser();

      const timestamp = new Date().getTime();

      await request()
        .post('/api/v1/auth/login')
        .send({
          email: 'test@email.net',
          password: 'password',
        })
        .expect(200);

      const user = await prisma.user.findUnique({
        where: { id },
      });

      expect(user?.lastSeen?.getTime()).toBeGreaterThanOrEqual(timestamp);
    });

    it('should respond with a `403` status code when 2fA is enabled', async () => {
      await UserFactory.create({
        email: 'test@email.net',
        password: 'password',
        twoFactor: {
          create: {
            secret: new OTPAuth.Secret().base32,
            confirmedAt: new Date(),
          },
        },
      });

      const { body, headers } = await request()
        .post('/api/v1/auth/login')
        .send({
          email: 'test@email.net',
          password: 'password',
        })
        .expect(403);

      expect(body).toHaveProperty('token');

      const stored = await findStoredToken(body.token);
      expect(stored?.type).toBe(TokenType.TOTP_STEP);

      expect(headers).toHaveProperty('www-authenticate');

      expect(body).toHaveProperty('status', 'PARTIAL_AUTH');
      expect(body).toHaveProperty('partialAuthType', 'TOTP_REQUIRED');
    });

    it('should respond with a `403` status code when email is not verified', async () => {
      await UserFactory.create({
        email: 'test2@email.net',
        emailVerified: false,
        password: 'password',
      });

      const { body } = await request()
        .post('/api/v1/auth/login')
        .send({
          email: 'test2@email.net',
          password: 'password',
          remember: true,
        })
        .expect(403);

      expect(body).toHaveProperty('token');

      const stored = await findStoredToken(body.token);
      expect(stored?.type).toBe(TokenType.RESEND_VERIFICATION);

      expect(body).toHaveProperty('status', 'PARTIAL_AUTH');
      expect(body).toHaveProperty('partialAuthType', 'EMAIL_NOT_VERIFIED');
    });

    it('should respond with a `403` status code when user is locked', async () => {
      await UserFactory.create({
        email: 'test@email.net',
        password: 'password',
        locked: true,
      });

      await request()
        .post('/api/v1/auth/login')
        .send({
          email: 'test@email.net',
          password: 'password',
        })
        .expect(403);
    });

    it('should respond with a `400` status code when given invalid credentials', async () => {
      await createUser();

      const { body } = await request()
        .post('/api/v1/auth/login')
        .send({
          email: 'test@email.net',
          password: 'wrongpassword',
        })
        .expect(400);

      expect(body).not.toHaveProperty('tokens');
      expect(body).not.toHaveProperty('user');
    });

    it('should respond with a `400` status code when the user cannot be found', async () => {
      const { body } = await request()
        .post('/api/v1/auth/login')
        .send({
          email: 'test@email.net',
          password: 'testpassword',
        })
        .expect(400);

      expect(body).not.toHaveProperty('token');
    });

    it('should rehash the password to argon2 when logging in with a legacy bcrypt hash', async () => {
      const { id } = await createUser();

      const userBefore = await prisma.user.findUniqueOrThrow({
        where: { id },
      });
      expect(userBefore.password.startsWith('$2')).toBe(true);

      await request()
        .post('/api/v1/auth/login')
        .send({
          email: 'test@email.net',
          password: 'password',
        })
        .expect(200);

      const userAfter = await prisma.user.findUniqueOrThrow({
        where: { id },
      });

      expect(userAfter.password.startsWith('$argon2')).toBe(true);
      expect(await argon2.verify(userAfter.password, 'password')).toBeTruthy();
    });

    it('should not rehash the password when it is already argon2', async () => {
      const { id } = await createUser();
      const argon2Hash = await argon2.hash('password');

      await prisma.user.update({
        where: { id },
        data: { password: argon2Hash },
      });

      await request()
        .post('/api/v1/auth/login')
        .send({
          email: 'test@email.net',
          password: 'password',
        })
        .expect(200);

      const userAfter = await prisma.user.findUniqueOrThrow({
        where: { id },
      });

      expect(userAfter.password).toBe(argon2Hash);
    });

    // TODO Rate limiter must not be mocked for this test
    it.skip('should respond with a `429` status code when too many invalid requests are send', async () => {
      const sendRequest = () => {
        return request().post('/api/v1/auth/login').send({
          email: 'test@email.net',
          password: 'wrongpassword',
        });
      };

      await Promise.all(Array.from({ length: 10 }, sendRequest));

      await sendRequest().expect(429);
    });
  });

  describe('POST /api/v1/auth/verify-otp', () => {
    const TOTP_SECRET = new OTPAuth.Secret().base32;

    const createUser = async () => {
      return UserFactory.create({
        email: 'test@email.net',
        password: 'password',
        twoFactor: {
          create: {
            secret: TOTP_SECRET,
            confirmedAt: new Date(),
          },
        },
      });
    };

    const generateTOTP = () => {
      const totp = new OTPAuth.TOTP({
        secret: OTPAuth.Secret.fromBase32(TOTP_SECRET),
        algorithm: 'SHA1',
        digits: 6,
        period: 30,
      });

      return totp.generate();
    };

    it('should respond with a `200` status code when totp is correct', async () => {
      const user = await createUser();
      const totp = generateTOTP();
      const token = await generateOTPToken(user);

      await request()
        .post('/api/v1/auth/verify-otp')
        .send({
          otp: totp,
          token,
        })
        .expect(200);
    });

    describe('response', () => {
      it('should set the session cookie for the web client', async () => {
        const user = await createUser();
        const totp = generateTOTP();
        const token = await generateOTPToken(user);

        const { token: csrfToken, cookies: csrfCookies } = await fetchCsrf();

        const { body, headers } = await request()
          .post('/api/v1/auth/verify-otp')
          .set('X-Client-Type', 'web')
          .set('Cookie', csrfCookies)
          .set('x-csrf-token', csrfToken)
          .send({
            otp: totp,
            token,
          })
          .expect(200);

        expect(body).not.toHaveProperty('tokens');
        expect(sessionCookie(headers['set-cookie'])).toBeDefined();
      });

      it('should remember the session when remember is set', async () => {
        const user = await createUser();
        const totp = generateTOTP();
        const token = await generateOTPToken(user);

        const { body } = await request()
          .post('/api/v1/auth/verify-otp')
          .send({
            otp: totp,
            token,
            remember: true,
          })
          .expect(200);

        const session = await prisma.session.findFirstOrThrow({
          where: { userId: user.id },
        });
        expect(session.remember).toBe(true);
        expect(session.tokenHash).toBe(
          hashSessionToken(body.tokens.access.token),
        );
      });
    });

    it('should respond with a `400` status code when totp is invalid', async () => {
      const user = await createUser();
      const token = await generateOTPToken(user);

      await request()
        .post('/api/v1/auth/verify-otp')
        .send({
          otp: '123456',
          token,
        })
        .expect(400);
    });

    it('should respond with a `400` status code when token is invalid', async () => {
      const user = await createUser();
      const totp = generateTOTP();

      const token = await generateAccessToken(user);

      await request()
        .post('/api/v1/auth/verify-otp')
        .send({
          otp: totp,
          token,
        })
        .expect(400);
    });

    it('should accept a valid recovery code and consume it', async () => {
      const user = await createUser();
      const token = await generateOTPToken(user);

      // Stored hashes use the normalized (dash-stripped, upper-cased) form.
      const recoveryCode = await prisma.twoFactorRecoveryCode.create({
        data: {
          userId: user.id,
          code: hashRecoveryCode('ABCDE12345'),
        },
      });

      await request()
        .post('/api/v1/auth/verify-otp')
        .send({
          // Client sends the formatted code; the server normalizes it.
          otp: 'ABCDE-12345',
          token,
        })
        .expect(200);

      const dbCode = await prisma.twoFactorRecoveryCode.findUnique({
        where: { id: recoveryCode.id },
      });
      expect(dbCode?.usedAt).not.toBeNull();
    });

    it('should reject an already used recovery code', async () => {
      const user = await createUser();
      const token = await generateOTPToken(user);

      await prisma.twoFactorRecoveryCode.create({
        data: {
          userId: user.id,
          code: hashRecoveryCode('ABCDE12345'),
          usedAt: new Date(),
        },
      });

      await request()
        .post('/api/v1/auth/verify-otp')
        .send({
          otp: 'ABCDE-12345',
          token,
        })
        .expect(400);
    });

    it('should reject an unknown recovery code', async () => {
      const user = await createUser();
      const token = await generateOTPToken(user);

      await request()
        .post('/api/v1/auth/verify-otp')
        .send({
          otp: 'ZZZZZ-99999',
          token,
        })
        .expect(400);
    });

    it('should lock the second factor after too many failed attempts', async () => {
      const user = await createUser();
      const token = await generateOTPToken(user);

      for (let i = 0; i < 5; i++) {
        await request()
          .post('/api/v1/auth/verify-otp')
          .send({
            otp: 'ZZZZZ-99999',
            token,
          })
          .expect(400);
      }

      // Even a correct code is rejected while locked
      await request()
        .post('/api/v1/auth/verify-otp')
        .send({
          otp: generateTOTP(),
          token,
        })
        .expect(429);

      const dbTwoFactor = await prisma.userTwoFactor.findUnique({
        where: { userId: user.id },
      });
      expect(dbTwoFactor?.lockedUntil).not.toBeNull();
      expect(dbTwoFactor?.failedAttempts).toBe(0);
    });

    it('should reset the failed attempt counter on success', async () => {
      const user = await createUser();
      const token = await generateOTPToken(user);

      for (let i = 0; i < 4; i++) {
        await request()
          .post('/api/v1/auth/verify-otp')
          .send({
            otp: 'ZZZZZ-99999',
            token,
          })
          .expect(400);
      }

      await request()
        .post('/api/v1/auth/verify-otp')
        .send({
          otp: generateTOTP(),
          token,
        })
        .expect(200);

      const dbTwoFactor = await prisma.userTwoFactor.findUnique({
        where: { userId: user.id },
      });
      expect(dbTwoFactor?.failedAttempts).toBe(0);
    });

    it('should accept a correct code after the lock has expired', async () => {
      const user = await createUser();
      const token = await generateOTPToken(user);

      await prisma.userTwoFactor.update({
        where: { userId: user.id },
        data: { lockedUntil: new Date(Date.now() - 1000) },
      });

      await request()
        .post('/api/v1/auth/verify-otp')
        .send({
          otp: generateTOTP(),
          token,
        })
        .expect(200);

      const dbTwoFactor = await prisma.userTwoFactor.findUnique({
        where: { userId: user.id },
      });
      expect(dbTwoFactor?.lockedUntil).toBeNull();
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('should end the current session only', async () => {
      const user = await UserFactory.create();
      const accessToken = await generateAccessToken(user);
      const otherDevice = await generateAccessToken(user);

      await request()
        .post(`/api/v1/auth/logout/`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(204);

      await request()
        .get('/api/v1/profile')
        .auth(accessToken, { type: 'bearer' })
        .expect(401);
      await request()
        .get('/api/v1/profile')
        .auth(otherDevice, { type: 'bearer' })
        .expect(200);
    });

    it('should clear the session cookie', async () => {
      const accessToken = await generateAccessToken(await UserFactory.create());

      const { headers } = await request()
        .post(`/api/v1/auth/logout/`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(204);

      expect(sessionCookie(headers['set-cookie'])).toMatch(/^[^=]+=;/);
    });

    it('should clear the session cookie when the session already ended', async () => {
      const { headers } = await request()
        .post(`/api/v1/auth/logout/`)
        .send()
        .expect(204);

      expect(sessionCookie(headers['set-cookie'])).toBeDefined();
    });
  });

  describe('session', () => {
    const MINUTE = 60 * 1000;
    const DAY = 24 * 60 * MINUTE;

    const createSession = async (
      times: { startedAt: Date; lastUsedAt: Date },
      remember = false,
    ) => {
      const user = await UserFactory.create();
      const accessToken = await generateAccessToken(user, { remember });
      await prisma.session.updateMany({
        where: { userId: user.id },
        data: times,
      });

      return { user, accessToken };
    };

    const profile = (accessToken: string) =>
      request().get('/api/v1/profile').auth(accessToken, { type: 'bearer' });

    it('should end after the idle timeout', async () => {
      const { user, accessToken } = await createSession({
        startedAt: new Date(Date.now() - 31 * MINUTE),
        lastUsedAt: new Date(Date.now() - 31 * MINUTE),
      });

      await profile(accessToken).expect(401);
      expect(await prisma.session.count({ where: { userId: user.id } })).toBe(
        0,
      );
    });

    it('should end after its lifetime, however active', async () => {
      const { accessToken } = await createSession({
        startedAt: new Date(Date.now() - 13 * 60 * MINUTE),
        lastUsedAt: new Date(),
      });

      await profile(accessToken).expect(401);
    });

    it('should last longer with remember', async () => {
      const { accessToken } = await createSession(
        {
          startedAt: new Date(Date.now() - 20 * DAY),
          lastUsedAt: new Date(Date.now() - 10 * DAY),
        },
        true,
      );

      await profile(accessToken).expect(200);
    });

    it('should end a remembered session after its lifetime', async () => {
      const { accessToken } = await createSession(
        {
          startedAt: new Date(Date.now() - 31 * DAY),
          lastUsedAt: new Date(),
        },
        true,
      );

      await profile(accessToken).expect(401);
    });

    it('should extend the idle timeout when used', async () => {
      const { user, accessToken } = await createSession({
        startedAt: new Date(Date.now() - 20 * MINUTE),
        lastUsedAt: new Date(Date.now() - 20 * MINUTE),
      });

      await profile(accessToken).expect(200);

      const session = await prisma.session.findFirstOrThrow({
        where: { userId: user.id },
      });
      expect(Date.now() - session.lastUsedAt.getTime()).toBeLessThan(MINUTE);
    });

    it('should mark the user as seen when used', async () => {
      const { user, accessToken } = await createSession({
        startedAt: new Date(Date.now() - 20 * MINUTE),
        lastUsedAt: new Date(Date.now() - 20 * MINUTE),
      });
      await prisma.user.update({
        where: { id: user.id },
        data: { lastSeen: new Date(Date.now() - 20 * MINUTE) },
      });

      await profile(accessToken).expect(200);

      const { lastSeen } = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });
      expect(Date.now() - lastSeen!.getTime()).toBeLessThan(MINUTE);
    });

    it('should refuse a locked user at once', async () => {
      const user = await UserFactory.create();
      const accessToken = await generateAccessToken(user);
      await prisma.user.update({
        where: { id: user.id },
        data: { locked: true },
      });

      await profile(accessToken).expect(401);
    });

    it('should refuse an unknown token', async () => {
      await profile('not-a-session').expect(401);
    });
  });

  describe('POST /api/v1/auth/forgot-password', () => {
    it('should respond with `204` status code when provided with valid email', async () => {
      await UserFactory.create({
        email: 'test@email.net',
      });

      await request()
        .post('/api/v1/auth/forgot-password')
        .send({
          email: 'test@email.net',
        })
        .expectOrPrint(204);
    });

    it('should respond with `204` status code when provided with invalid email', async () => {
      await request()
        .post('/api/v1/auth/forgot-password')
        .send({
          email: 'unknown@email.net',
        })
        .expect(204);
    });

    it('should store a token for the user when successful', async () => {
      const user = await UserFactory.create({
        email: 'test@email.net',
      });

      await request()
        .post('/api/v1/auth/forgot-password')
        .send({
          email: 'test@email.net',
        })
        .expect(204);

      const count = await prisma.token.count({
        where: {
          userId: user.id,
          type: TokenType.RESET_PASSWORD,
        },
      });

      expect(count).toBe(1);
    });

    it('should send an email to the user when successful', async () => {
      await UserFactory.create({
        email: 'test@email.net',
      });

      await request()
        .post('/api/v1/auth/forgot-password')
        .send({
          email: 'test@email.net',
        })
        .expect(204);

      await wait(100);

      expectEmailTo('test@email.net');
    });

    it('should mail an address at most five times an hour', async () => {
      await UserFactory.create({
        email: 'test@email.net',
      });

      for (let i = 0; i < 6; i++) {
        await request()
          .post('/api/v1/auth/forgot-password')
          .send({ email: 'test@email.net' })
          .expect(204);
      }

      await wait(100);
      expectEmailCount(5);
    });
  });

  describe('POST /api/v1/auth/reset-password', () => {
    type ResetPasswordContext = {
      token: string;
      user: User;
    };

    beforeEach<ResetPasswordContext>(async (context) => {
      const email = 'test@email.net';
      context.user = await UserFactory.create({ email });

      context.token = await createEmailToken(
        context.user,
        TokenType.RESET_PASSWORD,
      );
    });

    it<ResetPasswordContext>('should respond with `204` status code when provided with valid token and email', async (context) => {
      const data = {
        token: context.token,
        email: context.user.email,
        password: 'Lantern-Harbor-41',
      };

      await request()
        .post(`/api/v1/auth/reset-password/`)
        .send(data)
        .expect(204);
    });

    it<ResetPasswordContext>('should sign the user out everywhere', async (context) => {
      await generateAccessToken(context.user);

      const data = {
        token: context.token,
        email: context.user.email,
        password: 'Lantern-Harbor-41',
      };

      await request()
        .post(`/api/v1/auth/reset-password/`)
        .send(data)
        .expect(204);

      expect(
        await prisma.session.count({ where: { userId: context.user.id } }),
      ).toBe(0);
    });

    it<ResetPasswordContext>('should revoke all tokens of the user', async (context) => {
      await TokenFactory.create({
        type: TokenType.RESET_PASSWORD,
        user: { connect: { id: context.user.id } },
      });

      const data = {
        token: context.token,
        email: context.user.email,
        password: 'Lantern-Harbor-41',
      };

      await request()
        .post(`/api/v1/auth/reset-password/`)
        .send(data)
        .expect(204);

      const count = await prisma.token.count({
        where: {
          userId: context.user.id,
          blacklisted: false,
        },
      });

      expect(count).toBe(0);
    });

    it<ResetPasswordContext>('should respond with `400` status code when provided with invalid token', async (context) => {
      const data = {
        token: 'SomeInvalidToken',
        email: context.user.email,
        password: 'Lantern-Harbor-41',
      };

      await request()
        .post(`/api/v1/auth/reset-password/`)
        .send(data)
        .expect(400);
    });

    it<ResetPasswordContext>('should respond with `400` status code when provided with expired token', async (context) => {
      const data = {
        token: await createEmailToken(context.user, TokenType.RESET_PASSWORD, {
          expired: true,
        }),
        email: context.user.email,
        password: 'Lantern-Harbor-41',
      };

      await request()
        .post(`/api/v1/auth/reset-password/`)
        .send(data)
        .expect(400);
    });

    it<ResetPasswordContext>('should respond with `400` status code when provided with invalid email', async (context) => {
      const data = {
        token: context.token,
        email: context.user.email,
        password: '123',
      };

      await request()
        .post(`/api/v1/auth/reset-password/`)
        .send(data)
        .expect(400);
    });

    it<ResetPasswordContext>('should respond with `400` status code when provided with invalid password', async (context) => {
      const data = {
        token: context.token,
        email: 'invalid@email.net',
        password: 'Lantern-Harbor-41',
      };

      await request()
        .post(`/api/v1/auth/reset-password/`)
        .send(data)
        .expect(400);
    });
  });

  describe('POST /api/v1/auth/send-verification-email', () => {
    it('should respond with `204` status code when the user is authenticated', async () => {
      const user = await UserFactory.create({
        emailVerified: false,
      });
      const token = await generateSendVerifyEmailToken(user);

      await request()
        .post(`/api/v1/auth/send-verification-email/`)
        .send({ token })
        .expect(204);
    });

    it('should respond with `400` status code when the token is invalid', async () => {
      const user = await UserFactory.create({
        emailVerified: false,
      });
      const token = await generateAccessToken(user);

      await request()
        .post(`/api/v1/auth/send-verification-email/`)
        .send({ token })
        .expect(400);
    });

    it('should respond with `400` status code when user does not exist anymore', async () => {
      const user = await UserFactory.create({
        emailVerified: false,
      });
      const token = await generateSendVerifyEmailToken(user);
      // Delete user to simulate expired token
      await prisma.user.delete({
        where: { id: user.id },
      });

      await request()
        .post(`/api/v1/auth/send-verification-email/`)
        .send({ token })
        .expect(400);
    });

    it('should share its budget with the other mails to the address', async () => {
      const user = await UserFactory.create({
        email: 'test@email.net',
        emailVerified: false,
      });
      const token = await generateSendVerifyEmailToken(user);

      for (let i = 0; i < 5; i++) {
        await request()
          .post('/api/v1/auth/forgot-password')
          .send({ email: 'test@email.net' })
          .expect(204);
      }

      await request()
        .post(`/api/v1/auth/send-verification-email/`)
        .send({ token })
        .expect(429);
    });

    it('should refuse a sixth email within an hour', async () => {
      const user = await UserFactory.create({
        emailVerified: false,
      });
      const token = await generateSendVerifyEmailToken(user);
      const resend = () =>
        request().post(`/api/v1/auth/send-verification-email/`).send({ token });

      for (let i = 0; i < 5; i++) {
        await resend().expect(204);
      }
      await resend().expect(429);
    });

    it('should respond with `400` status code when the email is already verified', async () => {
      const user = await UserFactory.create({
        emailVerified: true,
      });
      const token = await generateSendVerifyEmailToken(user);

      await request()
        .post(`/api/v1/auth/send-verification-email/`)
        .send({ token })
        .expect(400);
    });

    it('should send an email to the user when successful', async () => {
      const user = await UserFactory.create({
        emailVerified: false,
      });
      const token = await generateSendVerifyEmailToken(user);

      await request()
        .post(`/api/v1/auth/send-verification-email/`)
        .send({ token })
        .expect(204);

      expectEmailTo(user.email);
    });
  });

  describe('POST /api/v1/auth/verify-email', () => {
    const verifyEmail = async (user: User) => {
      const token = await createEmailToken(user, TokenType.VERIFY_EMAIL);

      await request().post('/api/v1/auth/verify-email/').send({ token });
    };

    it('should make the user event manager if the user has pending invitations', async () => {
      const pending = await EventManagerFactory.create({
        event: { create: EventFactory.build() },
        invitation: {
          create: InvitationFactory.build({ email: 'test@email.net' }),
        },
      });
      const user = await UserFactory.create({
        email: 'test@email.net',
        emailVerified: false,
      });

      await verifyEmail(user);

      const manager = await prisma.eventManager.findUniqueOrThrow({
        where: { id: pending.id },
      });
      expect(manager.userId).toBe(user.id);
      expect(manager.invitationId).toBeNull();
      await expect(prisma.eventInvitation.count()).resolves.toBe(0);
    });

    it('should respond with `204` status code when provided with valid token', async () => {
      const user = await UserFactory.create();
      const token = await createEmailToken(user, TokenType.VERIFY_EMAIL);

      const data = {
        token,
      };

      await request().post(`/api/v1/auth/verify-email/`).send(data).expect(204);
    });

    it('should respond with `400` status code when provided without token', async () => {
      await request().post(`/api/v1/auth/verify-email/`).send({}).expect(400);
    });

    it('should respond with `400` status code when token is expired', async () => {
      const user = await UserFactory.create();
      const verifyToken = await createEmailToken(user, TokenType.VERIFY_EMAIL, {
        expired: true,
      });

      const data = {
        token: verifyToken,
      };

      await request().post(`/api/v1/auth/verify-email/`).send(data).expect(401);
    });

    it('should respond with `401` status code when token is invalid', async () => {
      const user = await UserFactory.create();
      await createEmailToken(user, TokenType.VERIFY_EMAIL);

      const data = {
        token: 'test123',
      };

      await request().post(`/api/v1/auth/verify-email/`).send(data).expect(401);
    });
  });

  describe('GET /api/v1/auth/csrf-token', () => {
    it('should respond with `200` status code', async () => {
      const { body } = await request()
        .get(`/api/v1/auth/csrf-token/`)
        .expect(200);

      expect(body).toHaveProperty('csrfToken');
    });
  });

  describe('CSRF protection', () => {
    // Only web clients (`X-Client-Type: web`) are subject to CSRF protection.
    // The shared `request()` helper defaults mutations to a non-web client (and
    // would therefore exempt them), so every test here opts back in explicitly.
    // `fetchCsrf()` returns the token together with the cookies it is bound to
    // (notably the dedicated `csrf-session` cookie), which must be forwarded for
    // the double-submit check to pass.
    it('should accept a cookie-authenticated mutation when the CSRF token matches the session', async () => {
      const user = await UserFactory.create();
      const accessToken = await generateAccessToken(user);
      const { token, cookies } = await fetchCsrf();

      await request()
        .patch('/api/v1/profile')
        .set('X-Client-Type', 'web')
        .set('Cookie', [...cookies, 'auth=' + accessToken])
        .set('x-csrf-token', token)
        .send({ name: 'Updated Name' })
        .expect(200);
    });

    it('should reject a cookie-authenticated mutation when the CSRF token was issued for a different session', async () => {
      const user = await UserFactory.create();
      const accessToken = await generateAccessToken(user);
      const { token, cookies } = await fetchCsrf();

      // Keep the token and its double-submit cookie, but swap out the
      // `csrf-session` cookie it was bound to. This mimics the cold-start race
      // where the surviving session cookie no longer matches the session the
      // token was minted for, which must be rejected.
      const tamperedCookies = cookies.map((cookie) =>
        cookie.startsWith('csrf-session=')
          ? 'csrf-session=' + randomUUID()
          : cookie,
      );

      const { body } = await request()
        .patch('/api/v1/profile')
        .set('X-Client-Type', 'web')
        .set('Cookie', [...tamperedCookies, 'auth=' + accessToken])
        .set('x-csrf-token', token)
        .send({ name: 'Updated Name' })
        .expect(403);

      // The frontend relies on this stable error code to recover by fetching a
      // fresh token and retrying the request.
      expect(body).toHaveProperty('errorCode', 'EBADCSRFTOKEN');
    });

    it('should reject a cookie-authenticated mutation without a CSRF token', async () => {
      const user = await UserFactory.create();
      const accessToken = await generateAccessToken(user);

      const { body } = await request()
        .patch('/api/v1/profile')
        .set('X-Client-Type', 'web')
        .set('Cookie', ['auth=' + accessToken])
        .send({ name: 'Updated Name' })
        .expect(403);

      expect(body).toHaveProperty('errorCode', 'EBADCSRFTOKEN');
    });

    it('should not require a CSRF token for bearer-authenticated requests', async () => {
      const user = await UserFactory.create();
      const accessToken = await generateAccessToken(user);

      // Force the web client type so the only thing exempting the request is the
      // Bearer authorization header.
      await request()
        .patch('/api/v1/profile')
        .set('X-Client-Type', 'web')
        .auth(accessToken, { type: 'bearer' })
        .send({ name: 'Updated Name' })
        .expect(200);
    });
  });
});
