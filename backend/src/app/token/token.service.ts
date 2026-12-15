import jwt from 'jsonwebtoken';
import moment, { type Moment } from 'moment';
import httpStatus from 'http-status';
import type { AppConfig } from '#config';
import ApiError from '#core/router/ApiError';
import { type Token, TokenType, type User } from '#generated/prisma/client.js';
import { BaseService } from '#core/base/BaseService';
import { injectable } from 'inversify';
import { Config } from '#core/ioc/decorators';

// Long enough to notice the mail after a holiday
const REVERT_EMAIL_CHANGE_DAYS = 7;

@injectable()
export class TokenService extends BaseService {
  constructor(@Config() private readonly config: AppConfig) {
    super();
  }

  private generateToken(
    userId: string,
    expires: Moment,
    type: TokenType,
    extra?: object,
  ): string {
    const secret = this.config.jwt.secret;

    const payload = {
      sub: userId,
      iat: moment().unix(),
      exp: expires.unix(),
      type,
      ...extra,
    };

    return jwt.sign(payload, secret, { algorithm: 'HS256' });
  }

  private async saveToken(
    token: string,
    userId: string,
    expires: Moment,
    type: TokenType,
    blacklisted = false,
  ): Promise<Token> {
    return this.prisma.token.create({
      data: {
        token,
        userId,
        expiresAt: expires.toDate(),
        type,
        blacklisted,
      },
    });
  }

  private async revokeTokens(userId: string, type?: TokenType) {
    return this.prisma.token.deleteMany({
      where: {
        userId,
        type,
      },
    });
  }

  private verifyToken(token: string, type: TokenType, scope?: string) {
    let payload;
    try {
      // token expiry is checked here
      payload = jwt.verify(token, this.config.jwt.secret, {
        algorithms: ['HS256'],
      });
    } catch (ignored) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid token');
    }

    /* c8 ignore next 3 */
    if (typeof payload === 'string') {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid token');
    }

    /* c8 ignore next 3 */
    if (payload.sub === undefined || typeof payload.sub !== 'string') {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid token sub');
    }

    if (payload.type !== type) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid token type');
    }

    if (scope !== undefined && payload.scope !== scope) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid token type');
    }

    return {
      ...payload,
      userId: payload.sub,
    };
  }

  async verifyDatabaseToken(token: string, type: TokenType): Promise<Token> {
    const payload = this.verifyToken(token, type);

    const userId = payload.sub;
    const tokenData = await this.prisma.token.findFirst({
      where: {
        token,
        type,
        userId,
        blacklisted: false,
        expiresAt: { gte: new Date() },
      },
    });

    if (!tokenData) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Invalid token');
    }

    return tokenData;
  }

  async generateResetPasswordToken(
    userId: string,
  ): Promise<string | undefined> {
    const expires = moment().add(
      this.config.jwt.resetPasswordExpirationMinutes,
      'minutes',
    );
    const type = TokenType.RESET_PASSWORD;
    const resetPasswordToken = this.generateToken(userId, expires, type);
    await this.revokeTokens(userId, type);
    await this.saveToken(resetPasswordToken, userId, expires, type);

    return resetPasswordToken;
  }

  async generateVerifyEmailToken(user: Pick<User, 'id'>): Promise<string> {
    const expires = moment().add(
      this.config.jwt.verifyEmailExpirationMinutes,
      'minutes',
    );
    const type = TokenType.VERIFY_EMAIL;
    const verifyEmailToken = this.generateToken(user.id, expires, type);
    await this.revokeTokens(user.id, type);
    await this.saveToken(verifyEmailToken, user.id, expires, type);

    return verifyEmailToken;
  }

  /** For the new address; replaces an earlier pending change. */
  async generateChangeEmailToken(userId: string, email: string) {
    const expires = moment().add(
      this.config.jwt.verifyEmailExpirationMinutes,
      'minutes',
    );
    const type = TokenType.CHANGE_EMAIL;
    const token = this.generateToken(userId, expires, type, { email });
    await this.revokeTokens(userId, type);
    await this.saveToken(token, userId, expires, type);

    return token;
  }

  /**
   * For the old address. Earlier ones stay valid: after A → B → C, the owner
   * of A still needs theirs.
   */
  async generateRevertEmailChangeToken(userId: string, email: string) {
    const expires = moment().add(REVERT_EMAIL_CHANGE_DAYS, 'days');
    const type = TokenType.REVERT_EMAIL_CHANGE;
    const token = this.generateToken(userId, expires, type, { email });
    await this.saveToken(token, userId, expires, type);

    return token;
  }

  /** Verifies and consumes an email change token. */
  async consumeEmailChangeToken(
    token: string,
    type: 'CHANGE_EMAIL' | 'REVERT_EMAIL_CHANGE',
  ): Promise<{ userId: string; email: string }> {
    const payload: Record<string, unknown> = this.verifyToken(token, type);
    const email = payload.email;
    const stored = await this.verifyDatabaseToken(token, type);

    if (typeof email !== 'string') {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid token');
    }

    await this.prisma.token.delete({ where: { id: stored.id } });

    return { userId: stored.userId, email };
  }

  generateTotpToken(user: Pick<User, 'id'>) {
    const expires = moment().add(5, 'minutes');
    return this.generateToken(user.id, expires, TokenType.RESTRICTED_ACCESS, {
      scope: 'OTP',
    });
  }

  generateSendVerifyEmailToken(user: Pick<User, 'id'>) {
    const expires = moment().add(5, 'minutes');
    return this.generateToken(user.id, expires, TokenType.RESTRICTED_ACCESS, {
      scope: 'SEND_VERIFY_EMAIL',
    });
  }

  verifyTotpToken(token: string) {
    return this.verifyToken(token, TokenType.RESTRICTED_ACCESS, 'OTP');
  }

  verifySendVerifyEmailToken(token: string) {
    return this.verifyToken(
      token,
      TokenType.RESTRICTED_ACCESS,
      'SEND_VERIFY_EMAIL',
    );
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
