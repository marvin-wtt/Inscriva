import { and, or } from '@prisma/orm-postgres/orm-client';
import type { Session, User } from '#generated/prisma/client.js';
import { type AppConfig } from '#config';
import ApiError from '#core/router/ApiError';
import httpStatus from 'http-status';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import { injectable } from 'inversify';
import { Config } from '#core/ioc/decorators.js';
import { randomBytes } from 'node:crypto';
import { hashToken } from '#core/encryption';

const TOKEN_BYTES = 32;
// `lastUsedAt` only needs minute precision, so most requests skip the write.
const TOUCH_INTERVAL_MS = 60 * 1000;
const USER_AGENT_MAX_LENGTH = 255;

// What guards read off `req.user` besides the user itself
interface SessionUser extends User {
  twoFactor: { confirmedAt: Date | null } | null;
  passkeys: number;
}

export type SessionWithUser = Session & { user: SessionUser };

type SessionTimes = Pick<Session, 'remember' | 'startedAt' | 'lastUsedAt'>;

@injectable()
export class SessionService {
  constructor(@Config() private readonly config: AppConfig) {}

  /** Start a session. The token is returned once; only its hash is kept. */
  async createSession(
    userId: string,
    options: {
      remember: boolean;
      userAgent?: string | undefined;
      secondFactor: boolean;
    },
  ): Promise<{ token: string; session: Session }> {
    const token = randomBytes(TOKEN_BYTES).toString('base64url');

    const session = await models().Session.create({
      userId,
      tokenHash: hashToken(token),
      remember: options.remember,
      secondFactor: options.secondFactor,
      userAgent: options.userAgent?.slice(0, USER_AGENT_MAX_LENGTH) ?? null,
    });

    return { token, session };
  }

  /**
   * The live session a token belongs to, or null. An expired session is
   * deleted on the spot; a locked or unverified user's sessions are refused.
   */
  async authenticate(token: string): Promise<SessionWithUser | null> {
    const row = await models()
      .Session.where({ tokenHash: hashToken(token) })
      .include('user', (owner) =>
        owner
          .include('twoFactor', (twoFactor) => twoFactor.select('confirmedAt'))
          .include('passkeys', (passkeys) => passkeys.count()),
      )
      .first();

    if (!row?.user) {
      return null;
    }
    const session = { ...row, user: row.user };

    const now = new Date();
    if (this.expiresAt(session) <= now) {
      await this.revokeSession(session.id);
      return null;
    }

    // Nor may an address that became unverified keep its sessions
    if (session.user.locked || !session.user.emailVerified) {
      return null;
    }

    // The user's last seen follows along, at the same throttled rate
    if (now.getTime() - session.lastUsedAt.getTime() >= TOUCH_INTERVAL_MS) {
      await ormTransaction(async () => {
        await models()
          .Session.where({ id: session.id })
          .updateAndCount({ lastUsedAt: now });
        await models()
          .User.where({ id: session.userId })
          .updateAndCount({ lastSeen: now });
      });
      session.lastUsedAt = now;
      session.user.lastSeen = now;
    }

    return session;
  }

  /** When the session ends unless it is used again. */
  expiresAt(session: SessionTimes): Date {
    const { idleTimeout } = this.limits(session.remember);

    return new Date(
      Math.min(
        this.endsAt(session).getTime(),
        session.lastUsedAt.getTime() + idleTimeout,
      ),
    );
  }

  /** When the session ends at the latest, however active. */
  endsAt(session: Pick<Session, 'remember' | 'startedAt'>): Date {
    const { lifetime } = this.limits(session.remember);

    return new Date(session.startedAt.getTime() + lifetime);
  }

  async getSessionsByUserId(userId: string): Promise<Session[]> {
    const sessions = await models()
      .Session.where({ userId })
      .orderBy((session) => session.lastUsedAt.desc())
      .all();

    // Expired rows linger until the next purge; they are signed out already.
    const now = new Date();
    return sessions.filter((session) => this.expiresAt(session) > now);
  }

  async deleteSession(userId: string, sessionId: string): Promise<void> {
    const count = await models()
      .Session.where({ id: sessionId, userId })
      .deleteAndCount();

    if (count === 0) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Session not found');
    }
  }

  /** The user just proved who they are again (`recentAuth()`). */
  /** A confirmation with a second factor upgrades the session for good. */
  async markAuthenticated(
    sessionId: string,
    secondFactor: boolean,
  ): Promise<void> {
    found(
      await models()
        .Session.where({ id: sessionId })
        .updateFirst({
          authenticatedAt: new Date(),
          ...(secondFactor ? { secondFactor: true } : {}),
        }),
    );
  }

  /**
   * After the user sets up a second factor: the setup already needed a recent
   * confirmation, with the earlier factor if there was one.
   */
  async markSecondFactor(sessionId: string): Promise<void> {
    found(
      await models()
        .Session.where({ id: sessionId })
        .updateFirst({ secondFactor: true }),
    );
  }

  async revokeSession(sessionId: string): Promise<void> {
    await models().Session.where({ id: sessionId }).deleteAndCount();
  }

  /** Sign the user out everywhere, except `exceptSessionId` when given. */
  async revokeUserSessions(
    userId: string,
    exceptSessionId?: string,
  ): Promise<void> {
    await models()
      .Session.where({ userId })
      .with(
        (sessions) =>
          exceptSessionId !== undefined &&
          sessions.where((session) => session.id.neq(exceptSessionId)),
      )
      .deleteAndCount();
  }

  async purgeExpiredSessions(): Promise<number> {
    const now = Date.now();
    const long = this.limits(true);
    const short = this.limits(false);
    const ago = (ms: number) => new Date(now - ms);

    return models()
      .Session.where((session) =>
        or(
          ...(
            [
              [true, long],
              [false, short],
            ] as const
          ).map(([remember, { idleTimeout, lifetime }]) =>
            and(
              session.remember.eq(remember),
              or(
                session.lastUsedAt.lt(ago(idleTimeout)),
                session.startedAt.lt(ago(lifetime)),
              ),
            ),
          ),
        ),
      )
      .deleteAndCount();
  }

  private limits(remember: boolean) {
    const session = this.config.session;

    return remember
      ? {
          idleTimeout: session.rememberIdleTimeout,
          lifetime: session.rememberLifetime,
        }
      : { idleTimeout: session.idleTimeout, lifetime: session.lifetime };
  }
}

// Tokens are 256 random bits, so a fast unsalted hash is enough: there is
// nothing to guess, only a database copy to make useless.
