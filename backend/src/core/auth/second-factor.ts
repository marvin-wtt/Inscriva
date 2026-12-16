import type { Request } from 'express';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';
import type { PrismaTransaction } from '#core/database/transaction';
import {
  LAST_SECOND_FACTOR,
  SECOND_FACTOR_REQUIRED,
  SECOND_FACTOR_SETUP_REQUIRED,
} from '@inscriva/common/entities';

// What the session strategy loads onto `req.user`
interface SecondFactorUser {
  twoFactor?: { confirmedAt: Date | null } | null;
  _count?: { passkeys: number };
}

const requestUser = (req: Request): SecondFactorUser | undefined => req.user;

/** Confirmed TOTP or at least one passkey. */
export function hasSecondFactor(user: SecondFactorUser | undefined): boolean {
  return (
    user?.twoFactor?.confirmedAt != null || (user?._count?.passkeys ?? 0) > 0
  );
}

async function storedSecondFactors(
  tx: PrismaTransaction,
  userId: string,
): Promise<number> {
  const [totp, passkeys] = await Promise.all([
    tx.userTwoFactor.count({ where: { userId, confirmedAt: { not: null } } }),
    tx.userPasskey.count({ where: { userId } }),
  ]);

  return totp + passkeys;
}

/**
 * Runs `remove` and refuses it when it takes away the user's last second
 * factor. Locking the user row keeps two removals from passing together.
 */
export async function keepSecondFactor<T>(
  tx: PrismaTransaction,
  userId: string,
  remove: () => Promise<T>,
): Promise<T> {
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
  const before = await storedSecondFactors(tx, userId);
  const result = await remove();

  if (before > 0 && (await storedSecondFactors(tx, userId)) === 0) {
    throw new ApiError(
      httpStatus.CONFLICT,
      'Add another passkey or an authenticator app before removing this one',
      { code: LAST_SECOND_FACTOR },
    );
  }

  return result;
}

export function userHasSecondFactor(req: Request): boolean {
  return hasSecondFactor(requestUser(req));
}

/** The session signed in or confirmed with a passkey or an authenticator code. */
export function sessionHasSecondFactor(req: Request): boolean {
  return req.authSession?.secondFactor === true;
}

/**
 * - `confirm`: the user has a second factor, but this session didn't use it
 * - `setup`: the user has none yet
 */
export type SecondFactorStatus = 'ok' | 'confirm' | 'setup';

const missing = new WeakMap<Request, Exclude<SecondFactorStatus, 'ok'>>();

/** Whether the user may go past account settings on this request. */
export function secondFactorStatus(req: Request): SecondFactorStatus {
  const user = requestUser(req);
  if (!user || sessionHasSecondFactor(req)) {
    return 'ok';
  }

  return hasSecondFactor(user) ? 'confirm' : 'setup';
}

export function markSecondFactorMissing(
  req: Request,
  status: Exclude<SecondFactorStatus, 'ok'>,
): void {
  missing.set(req, status);
}

export function secondFactorMissing(
  req: Request,
): Exclude<SecondFactorStatus, 'ok'> | undefined {
  return missing.get(req);
}

/** The error a client answers by confirming with, or setting up, a second factor. */
export function secondFactorError(
  status: Exclude<SecondFactorStatus, 'ok'>,
): ApiError {
  return status === 'confirm'
    ? new ApiError(
        httpStatus.FORBIDDEN,
        'Please confirm it is you with your second factor',
        { code: SECOND_FACTOR_REQUIRED },
      )
    : new ApiError(
        httpStatus.FORBIDDEN,
        'Set up a passkey or two-factor authentication to continue',
        { code: SECOND_FACTOR_SETUP_REQUIRED },
      );
}
