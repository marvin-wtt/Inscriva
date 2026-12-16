import { describe, expect, it } from 'vitest';
import type { Request, Response } from 'express';
import { secondFactorStatus } from '#core/auth/second-factor';
import { auth } from '#core/auth/auth.middleware';

const fakeReq = (user: object, secondFactor = false): Request =>
  ({
    user: { id: 'user-1', ...user },
    authSession: { secondFactor },
    isUnauthenticated: () => false,
  }) as unknown as Request;

function runAuth(
  req: Request,
  options?: Parameters<typeof auth>[0],
): Promise<unknown> {
  // Express passes a synchronous throw on like `next(error)`
  return new Promise((resolve) => {
    try {
      auth(options)(req, {} as Response, resolve);
    } catch (error) {
      resolve(error);
    }
  });
}

describe('secondFactorStatus', () => {
  it('passes a session that used a second factor', () => {
    const req = fakeReq({ _count: { passkeys: 1 } }, true);

    expect(secondFactorStatus(req)).toBe('ok');
  });

  it.each([
    ['a passkey', { _count: { passkeys: 1 } }],
    ['an authenticator app', { twoFactor: { confirmedAt: new Date() } }],
  ])('asks a user with %s to confirm with it', (_, user) => {
    expect(secondFactorStatus(fakeReq(user))).toBe('confirm');
  });

  it('asks a user without one to set it up', () => {
    expect(secondFactorStatus(fakeReq({}))).toBe('setup');
  });
});

describe('auth', () => {
  it('refuses a user without a second factor', async () => {
    await expect(runAuth(fakeReq({}))).resolves.toMatchObject({
      statusCode: 403,
    });
  });

  it('lets account routes through to set one up', async () => {
    await expect(
      runAuth(fakeReq({}), { secondFactor: 'setup' }),
    ).resolves.toBeUndefined();
  });

  it('keeps a user who has one but did not use it off account routes', async () => {
    await expect(
      runAuth(fakeReq({ _count: { passkeys: 1 } }), { secondFactor: 'setup' }),
    ).resolves.toMatchObject({ statusCode: 403 });
  });

  it('lets that user through to confirm with it', async () => {
    await expect(
      runAuth(fakeReq({ _count: { passkeys: 1 } }), {
        secondFactor: 'confirm',
      }),
    ).resolves.toBeUndefined();
  });
});
