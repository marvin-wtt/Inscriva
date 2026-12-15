import { describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import {
  admin,
  ADMIN_ACCESS_REQUIRED,
  ADMIN_TWO_FACTOR_REQUIRED,
  guard,
  markAdminAccessRequired,
} from '#core/guard';
import ApiError from '#core/router/ApiError';
import { markSecondFactorMissing } from '#core/auth/second-factor';
import {
  SECOND_FACTOR_REQUIRED,
  SECOND_FACTOR_SETUP_REQUIRED,
} from '@inscriva/common/entities';

// `secondFactor`: the session signed in or confirmed with it
const fakeReq = (user?: object, secondFactor = true): Request =>
  ({
    user,
    authSession: user ? { secondFactor } : undefined,
    isUnauthenticated: () => user === undefined,
  }) as unknown as Request;

const withTwoFactor = { confirmedAt: new Date() };

async function runGuard(
  req: Request,
  guardFn?: () => boolean,
): Promise<unknown> {
  const next = vi.fn<(err?: unknown) => void>();
  guard(guardFn)(req, {} as Response, next as NextFunction);
  await vi.waitFor(() => {
    expect(next).toHaveBeenCalled();
  });

  return next.mock.calls[0]?.[0];
}

describe('admin', () => {
  it('passes an administrator with confirmed 2FA', () => {
    expect(admin(fakeReq({ role: 'ADMIN', twoFactor: withTwoFactor }))).toBe(
      true,
    );
  });

  it('refuses an administrator whose session skipped the second factor', () => {
    expect(
      admin(fakeReq({ role: 'ADMIN', twoFactor: withTwoFactor }, false)),
    ).toBe(false);
  });

  it('refuses a regular user', () => {
    expect(admin(fakeReq({ role: 'USER', twoFactor: withTwoFactor }))).toBe(
      false,
    );
  });
});

describe('guard', () => {
  it('lets an administrator with 2FA through an admin-only route', async () => {
    const result = await runGuard(
      fakeReq({ role: 'ADMIN', twoFactor: withTwoFactor }),
    );

    expect(result).toBeUndefined();
  });

  it('asks an administrator without 2FA to set it up', async () => {
    const result = await runGuard(
      fakeReq({ role: 'ADMIN', twoFactor: null }, false),
    );

    expect(result).toBeInstanceOf(ApiError);
    expect(result).toMatchObject({
      statusCode: 403,
      code: ADMIN_TWO_FACTOR_REQUIRED,
    });
  });

  it('asks an administrator with a passkey to confirm with it', async () => {
    const result = await runGuard(
      fakeReq(
        { role: 'ADMIN', twoFactor: null, _count: { passkeys: 1 } },
        false,
      ),
    );

    expect(result).toMatchObject({
      statusCode: 403,
      code: SECOND_FACTOR_REQUIRED,
    });
  });

  it.each([
    ['confirm', SECOND_FACTOR_REQUIRED],
    ['setup', SECOND_FACTOR_SETUP_REQUIRED],
  ] as const)(
    'tells a role holder why their role did not apply (%s)',
    async (status, code) => {
      const req = fakeReq({ role: 'USER' }, false);
      const result = await runGuard(req, () => {
        markSecondFactorMissing(req, status);
        return false;
      });

      expect(result).toMatchObject({ statusCode: 403, code });
    },
  );

  it('judges an administrator by the guard function like anyone else', async () => {
    const result = await runGuard(
      fakeReq({ role: 'ADMIN', twoFactor: withTwoFactor }),
      () => false,
    );

    expect(result).toMatchObject({ statusCode: 403, code: undefined });
  });

  it('asks an administrator to request access when a scoped check needed it', async () => {
    const req = fakeReq({ role: 'ADMIN', twoFactor: withTwoFactor });
    const result = await runGuard(req, () => {
      markAdminAccessRequired(req);
      return false;
    });

    expect(result).toMatchObject({
      statusCode: 403,
      code: ADMIN_ACCESS_REQUIRED,
    });
  });

  it('still passes an administrator without 2FA on their own permissions', async () => {
    const result = await runGuard(
      fakeReq({ role: 'ADMIN', twoFactor: null }, false),
      () => true,
    );

    expect(result).toBeUndefined();
  });

  it('refuses a regular user with a plain 403', async () => {
    const result = await runGuard(fakeReq({ role: 'USER', twoFactor: null }));

    expect(result).toMatchObject({ statusCode: 403, code: undefined });
  });
});
