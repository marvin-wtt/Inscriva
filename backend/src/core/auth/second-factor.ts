import type { Request } from 'express';
import prisma from '#core/database/database.client';

export const SECOND_FACTOR_GRACE_DAYS = 30;
const GRACE_MS = SECOND_FACTOR_GRACE_DAYS * 24 * 60 * 60 * 1000;

// What the session strategy loads onto `req.user`
interface SecondFactorUser {
  id: string;
  twoFactor?: { confirmedAt: Date | null } | null;
  _count?: { passkeys: number };
  secondFactorRequiredSince?: Date | null;
}

const requestUser = (req: Request) => req.user as SecondFactorUser | undefined;

/** Confirmed TOTP or at least one passkey. */
export function hasSecondFactor(user: SecondFactorUser | undefined): boolean {
  return (
    user?.twoFactor?.confirmedAt != null || (user?._count?.passkeys ?? 0) > 0
  );
}

export function userHasSecondFactor(req: Request): boolean {
  return hasSecondFactor(requestUser(req));
}

/** The session signed in or confirmed with a passkey or an authenticator code. */
export function sessionHasSecondFactor(req: Request): boolean {
  return req.authSession?.secondFactor === true;
}

export function secondFactorDeadline(since: Date): Date {
  return new Date(since.getTime() + GRACE_MS);
}

/**
 * - `confirm`: the user has a second factor, but this session didn't use it
 * - `setup`: the user has none, and the grace period is over
 */
export type SecondFactorStatus = 'ok' | 'confirm' | 'setup';

const statusCache = new WeakMap<Request, Promise<SecondFactorStatus>>();
const missing = new WeakMap<Request, Exclude<SecondFactorStatus, 'ok'>>();

/**
 * Whether a role's data may be served on this request. The grace period
 * starts the first time it is asked without a second factor.
 */
export function roleSecondFactorStatus(
  req: Request,
): Promise<SecondFactorStatus> {
  let status = statusCache.get(req);
  if (!status) {
    status = resolveStatus(req);
    statusCache.set(req, status);
  }

  return status;
}

async function resolveStatus(req: Request): Promise<SecondFactorStatus> {
  const user = requestUser(req);
  if (!user || sessionHasSecondFactor(req)) {
    return 'ok';
  }

  if (hasSecondFactor(user)) {
    return 'confirm';
  }

  let since = user.secondFactorRequiredSince ?? null;
  if (!since) {
    since = new Date();
    await prisma.user.updateMany({
      where: { id: user.id, secondFactorRequiredSince: null },
      data: { secondFactorRequiredSince: since },
    });
    user.secondFactorRequiredSince = since;
  }

  return Date.now() < secondFactorDeadline(since).getTime() ? 'ok' : 'setup';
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
