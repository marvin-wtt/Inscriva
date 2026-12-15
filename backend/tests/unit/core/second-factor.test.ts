import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Request } from 'express';

const { updateMany } = vi.hoisted(() => ({ updateMany: vi.fn() }));

vi.mock('#core/database/database.client', () => ({
  default: { user: { updateMany } },
}));

const { roleSecondFactorStatus, SECOND_FACTOR_GRACE_DAYS } =
  await import('#core/auth/second-factor');

const DAY_MS = 24 * 60 * 60 * 1000;

const fakeReq = (user: object, secondFactor = false): Request =>
  ({
    user: { id: 'user-1', ...user },
    authSession: { secondFactor },
  }) as unknown as Request;

afterEach(() => {
  vi.clearAllMocks();
});

describe('roleSecondFactorStatus', () => {
  it('passes a session that used a second factor', async () => {
    const req = fakeReq({ _count: { passkeys: 1 } }, true);

    await expect(roleSecondFactorStatus(req)).resolves.toBe('ok');
  });

  it.each([
    ['a passkey', { _count: { passkeys: 1 } }],
    ['an authenticator app', { twoFactor: { confirmedAt: new Date() } }],
  ])('asks a user with %s to confirm with it', async (_, user) => {
    await expect(roleSecondFactorStatus(fakeReq(user))).resolves.toBe(
      'confirm',
    );
  });

  it('starts the grace period on the first request without a second factor', async () => {
    const req = fakeReq({ secondFactorRequiredSince: null });

    await expect(roleSecondFactorStatus(req)).resolves.toBe('ok');
    await roleSecondFactorStatus(req);

    expect(updateMany).toHaveBeenCalledOnce();
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'user-1', secondFactorRequiredSince: null },
      }),
    );
  });

  it('passes during the grace period', async () => {
    const since = new Date(
      Date.now() - (SECOND_FACTOR_GRACE_DAYS - 1) * DAY_MS,
    );

    await expect(
      roleSecondFactorStatus(fakeReq({ secondFactorRequiredSince: since })),
    ).resolves.toBe('ok');
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('asks for the setup once the grace period is over', async () => {
    const since = new Date(
      Date.now() - (SECOND_FACTOR_GRACE_DAYS + 1) * DAY_MS,
    );

    await expect(
      roleSecondFactorStatus(fakeReq({ secondFactorRequiredSince: since })),
    ).resolves.toBe('setup');
  });
});
