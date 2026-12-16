import moment, { type Moment } from 'moment';
import httpStatus from 'http-status';
import type { AppConfig } from '#config';
import ApiError from '#core/router/ApiError';
import { type Token, TokenType, type User } from '#generated/prisma/client.js';
import { BaseService } from '#core/base/BaseService';
import { injectable } from 'inversify';
import { Config } from '#core/ioc/decorators';
import { randomBytes } from 'node:crypto';
import { hashToken } from '#core/encryption';

@injectable()
export class TokenService extends BaseService {
  constructor(@Config() private readonly config: AppConfig) {
    super();
  }

  /**
   * A random value for a link or sign-in step. Only its hash is stored, so a
   * database dump yields no working token. Replaces earlier ones of the type.
   */
  private async issueToken(
    userId: string,
    type: TokenType,
    expires: Moment,
    email?: string,
  ): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await this.revokeTokens(userId, type);
    await this.prisma.token.create({
      data: {
        tokenHash: hashToken(token),
        userId,
        type,
        email,
        expiresAt: expires.toDate(),
      },
    });

    return token;
  }

  private async revokeTokens(userId: string, type?: TokenType) {
    return this.prisma.token.deleteMany({
      where: {
        userId,
        type,
      },
    });
  }

  async verifyDatabaseToken(token: string, type: TokenType): Promise<Token> {
    const tokenData = await this.prisma.token.findFirst({
      where: {
        tokenHash: hashToken(token),
        type,
        blacklisted: false,
        expiresAt: { gte: new Date() },
      },
    });

    if (!tokenData) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid token');
    }

    return tokenData;
  }

  async generateResetPasswordToken(userId: string): Promise<string> {
    const expires = moment().add(
      this.config.tokens.resetPasswordExpirationMinutes,
      'minutes',
    );

    return this.issueToken(userId, TokenType.RESET_PASSWORD, expires);
  }

  async generateVerifyEmailToken(user: Pick<User, 'id'>): Promise<string> {
    const expires = moment().add(
      this.config.tokens.verifyEmailExpirationMinutes,
      'minutes',
    );

    return this.issueToken(user.id, TokenType.VERIFY_EMAIL, expires);
  }

  /** For the new address; replaces an earlier pending change. */
  async generateChangeEmailToken(userId: string, email: string) {
    const expires = moment().add(
      this.config.tokens.verifyEmailExpirationMinutes,
      'minutes',
    );

    return this.issueToken(userId, TokenType.CHANGE_EMAIL, expires, email);
  }

  /** Verifies and consumes an email change token. */
  async consumeEmailChangeToken(
    token: string,
  ): Promise<{ userId: string; email: string }> {
    const stored = await this.verifyDatabaseToken(
      token,
      TokenType.CHANGE_EMAIL,
    );
    if (stored.email === null) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid token');
    }

    await this.prisma.token.delete({ where: { id: stored.id } });

    return { userId: stored.userId, email: stored.email };
  }

  // The sign-in steps: five minutes, for the browser that passed the step before

  async generateTotpToken(user: Pick<User, 'id'>): Promise<string> {
    return this.issueToken(
      user.id,
      TokenType.TOTP_STEP,
      moment().add(5, 'minutes'),
    );
  }

  /** Stays valid after a wrong code; use {@link consumeTotpToken} on success. */
  async verifyTotpToken(token: string): Promise<{ userId: string }> {
    const { userId } = await this.verifyDatabaseToken(
      token,
      TokenType.TOTP_STEP,
    );

    return { userId };
  }

  /** Once the code was accepted; a second sign-in with it fails. */
  async consumeTotpToken(token: string): Promise<void> {
    const { count } = await this.prisma.token.deleteMany({
      where: { tokenHash: hashToken(token), type: TokenType.TOTP_STEP },
    });

    if (count === 0) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid token');
    }
  }

  // Not consumed: the page lets the user send the mail again
  async generateSendVerifyEmailToken(user: Pick<User, 'id'>): Promise<string> {
    return this.issueToken(
      user.id,
      TokenType.RESEND_VERIFICATION,
      moment().add(5, 'minutes'),
    );
  }

  async verifySendVerifyEmailToken(token: string): Promise<{ userId: string }> {
    const { userId } = await this.verifyDatabaseToken(
      token,
      TokenType.RESEND_VERIFICATION,
    );

    return { userId };
  }

  async blacklistTokens(userId: string): Promise<void> {
    await this.prisma.token.updateMany({
      data: {
        blacklisted: true,
      },
      where: { userId },
    });
  }

  async deleteExpiredTokens() {
    const refDate = moment().subtract(1, 'hour').toDate();

    return this.prisma.token.deleteMany({
      where: {
        expiresAt: {
          lte: refDate,
        },
      },
    });
  }

  async purgeExpiredTokens(): Promise<number> {
    const result = await this.deleteExpiredTokens();

    return result.count;
  }

  deleteTokenById = async (id: number) => {
    await this.prisma.token.delete({ where: { id } });
  };
}
