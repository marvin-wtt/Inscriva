import moment, { type Moment } from 'moment';
import httpStatus from 'http-status';
import type { AppConfig } from '#config';
import ApiError from '#core/router/ApiError';
import { type Token, TokenType, type User } from '#generated/prisma/client.js';
import { found } from '#core/database/found';
import { models } from '#core/database/orm.client';
import { injectable } from 'inversify';
import { Config } from '#core/ioc/decorators';
import { randomBytes } from 'node:crypto';
import { hashToken } from '#core/encryption';

@injectable()
export class TokenService {
  constructor(@Config() private readonly config: AppConfig) {}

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
    await models().Token.create({
      tokenHash: hashToken(token),
      userId,
      type,
      email,
      expiresAt: expires.toDate(),
    });

    return token;
  }

  private async revokeTokens(userId: string, type: TokenType) {
    await models().Token.where({ userId, type }).deleteAndCount();
  }

  async verifyDatabaseToken(token: string, type: TokenType): Promise<Token> {
    const tokenData = await models()
      .Token.where({ tokenHash: hashToken(token), type, blacklisted: false })
      .where((row) => row.expiresAt.gte(new Date()))
      .first();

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

    await this.deleteTokenById(stored.id);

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
    const count = await models()
      .Token.where({ tokenHash: hashToken(token), type: TokenType.TOTP_STEP })
      .deleteAndCount();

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
    await models()
      .Token.where({ userId })
      .updateAndCount({ blacklisted: true });
  }

  async purgeExpiredTokens(): Promise<number> {
    const refDate = moment().subtract(1, 'hour').toDate();

    return models()
      .Token.where((token) => token.expiresAt.lte(refDate))
      .deleteAndCount();
  }

  deleteTokenById = async (id: number) => {
    found(await models().Token.where({ id }).deleteFirst());
  };
}
