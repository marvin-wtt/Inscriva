import httpStatus from 'http-status';
import { UserService } from '#app/user/user.service';
import { TokenService } from '#app/token/token.service';
import ApiError from '#core/router/ApiError';
import { TokenType } from '#generated/prisma/client.js';
import { SessionService } from '#app/session/session.service';
import { isPasswordMatch, passwordNeedsRehash } from '#core/encryption';
import { BaseService } from '#core/base/BaseService';
import { inject, injectable } from 'inversify';
import { PasskeyService } from '#app/passkey/passkey.service';
import type { AuthenticationResponseJSON } from '@simplewebauthn/server';

@injectable()
export class AuthService extends BaseService {
  constructor(
    @inject(UserService) private readonly userService: UserService,
    @inject(TokenService) private readonly tokenService: TokenService,
    @inject(PasskeyService) private readonly passkeyService: PasskeyService,
    @inject(SessionService) private readonly sessionService: SessionService,
  ) {
    super();
  }

  async loginWithEmailPassword(email: string, password: string) {
    const user = await this.userService.getUserByEmail(email);

    if (!user || !(await isPasswordMatch(password, user.password))) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        'Incorrect email or password.',
      );
    }

    if (passwordNeedsRehash(user.password)) {
      await this.userService.updateUserById(user.id, { password });
    }

    if (user.locked) {
      throw new ApiError(httpStatus.FORBIDDEN, 'Account is locked');
    }

    return user;
  }

  async loginWithPasskey(
    response: AuthenticationResponseJSON,
    sessionId: string,
  ) {
    const user = await this.passkeyService.verifyAuthentication(
      response,
      sessionId,
    );

    if (user.locked) {
      throw new ApiError(httpStatus.FORBIDDEN, 'Account is locked');
    }

    return user;
  }

  async logout(sessionId: string): Promise<void> {
    await this.sessionService.revokeSession(sessionId);
  }

  async resetPassword(
    token: string,
    email: string,
    password: string,
  ): Promise<void> {
    const resetPasswordTokenData = await this.tokenService.verifyDatabaseToken(
      token,
      TokenType.RESET_PASSWORD,
    );
    const user = await this.userService.getUserById(
      resetPasswordTokenData.userId,
    );
    if (user?.email !== email) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid token');
    }

    await this.userService.updateUserById(user.id, {
      password,
      emailVerified: true,
    });

    await this.revokeAllUserTokens(user.id);
  }

  /**
   * Sign the user out everywhere and void their emailed links. Pass the
   * current session to keep it, e.g. when users change their own password.
   */
  async revokeAllUserTokens(userId: string, exceptSessionId?: string) {
    await this.sessionService.revokeUserSessions(userId, exceptSessionId);
    await this.tokenService.blacklistTokens(userId);
  }

  async verifyEmail(token: string): Promise<void> {
    let verifyEmailTokenData;
    try {
      verifyEmailTokenData = await this.tokenService.verifyDatabaseToken(
        token,
        TokenType.VERIFY_EMAIL,
      );
    } catch (e: unknown) {
      // Change status code of api error
      if (e instanceof ApiError) {
        e.statusCode = httpStatus.UNAUTHORIZED;
      }
      throw e;
    }

    // Tokens go only once verified, so a failed attempt can be retried.
    await this.userService.updateUserById(verifyEmailTokenData.userId, {
      emailVerified: true,
    });

    await this.prisma.token.deleteMany({
      where: {
        userId: verifyEmailTokenData.userId,
        type: TokenType.VERIFY_EMAIL,
      },
    });
  }
}
