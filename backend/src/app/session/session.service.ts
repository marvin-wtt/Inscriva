import type { Prisma, Session } from '#generated/prisma/client.js';
import { type AppConfig } from '#config';
import ApiError from '#core/router/ApiError';
import httpStatus from 'http-status';
import { BaseService } from '#core/base/BaseService';
import { injectable } from 'inversify';
import { Config } from '#core/ioc/decorators.js';
import { randomBytes } from 'node:crypto';
import { hashToken } from '#core/encryption';

const TOKEN_BYTES = 32;
// `lastUsedAt` only needs minute precision, so most requests skip the write.
const TOUCH_INTERVAL_MS = 60 * 1000;
const USER_AGENT_MAX_LENGTH = 255;

// What guards read off `req.user` besides the user itself
const sessionUserInclude = {
  twoFactor: { select: { confirmedAt: true } },
  _count: { select: { passkeys: true } },
} satisfies Prisma.UserInclude;

export type SessionUser = Prisma.UserGetPayload<{
  include: typeof sessionUserInclude;
}>;

export type SessionWithUser = Session & { user: SessionUser };

type SessionTimes = Pick<Session, 'remember' | 'startedAt' | 'lastUsedAt'>;

@injectable()
export class SessionService extends BaseService {
  constructor(@Config() private readonly config: AppConfig) {
    super();
  }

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

    const session = await this.prisma.session.create({
      data: {
        userId,
        tokenHash: hashToken(token),
        remember: options.remember,
        secondFactor: options.secondFactor,
        userAgent: options.userAgent?.slice(0, USER_AGENT_MAX_LENGTH) ?? null,
      },
    });

    return { token, session };
  }

  /**
   * The live session a token belongs to, or null. An expired session is
   * deleted on the spot; a locked or unverified user's sessions are refused.
   */
  async authenticate(token: string): Promise<SessionWithUser | null> {
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: { include: sessionUserInclude } },
    });

    if (!session) {
      return null;
    }

    const now = new Date();
    if (this.expiresAt(session) <= now) {
      await this.prisma.session.deleteMany({ where: { id: session.id } });
      return null;
    }

    // Nor may an address that became unverified keep its sessions
    if (session.user.locked || !session.user.emailVerified) {
      return null;
    }

    // The user's last seen follows along, at the same throttled rate
    if (now.getTime() - session.lastUsedAt.getTime() >= TOUCH_INTERVAL_MS) {
      await this.prisma.$transaction([
        this.prisma.session.updateMany({
          where: { id: session.id },
          data: { lastUsedAt: now },
        }),
        this.prisma.user.updateMany({
          where: { id: session.userId },
          data: { lastSeen: now },
        }),
      ]);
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
    const sessions = await this.prisma.session.findMany({
      where: { userId },
      orderBy: { lastUsedAt: 'desc' },
    });

    // Expired rows linger until the next purge; they are signed out already.
    const now = new Date();
    return sessions.filter((session) => this.expiresAt(session) > now);
  }

  async deleteSession(userId: string, sessionId: string): Promise<void> {
    const { count } = await this.prisma.session.deleteMany({
      where: { id: sessionId, userId },
    });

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
    await this.prisma.session.update({
      where: { id: sessionId },
      data: {
        authenticatedAt: new Date(),
        ...(secondFactor ? { secondFactor: true } : {}),
      },
    });
  }

  /**
   * After the user sets up a second factor: the setup already needed a recent
   * confirmation, with the earlier factor if there was one.
   */
  async markSecondFactor(sessionId: string): Promise<void> {
    await this.prisma.session.update({
      where: { id: sessionId },
      data: { secondFactor: true },
    });
  }

  async revokeSession(sessionId: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { id: sessionId } });
  }

  /** Sign the user out everywhere, except `exceptSessionId` when given. */
  async revokeUserSessions(
    userId: string,
    exceptSessionId?: string,
  ): Promise<void> {
    await this.prisma.session.deleteMany({
      where: {
        userId,
        ...(exceptSessionId !== undefined && { id: { not: exceptSessionId } }),
      },
    });
  }

  async purgeExpiredSessions(): Promise<number> {
    const now = Date.now();
    const expired = (remember: boolean) => {
      const { idleTimeout, lifetime } = this.limits(remember);

      return {
        remember,
        OR: [
          { lastUsedAt: { lt: new Date(now - idleTimeout) } },
          { startedAt: { lt: new Date(now - lifetime) } },
        ],
      };
    };

    const { count } = await this.prisma.session.deleteMany({
      where: { OR: [expired(true), expired(false)] },
    });

    return count;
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
