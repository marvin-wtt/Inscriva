import httpStatus from 'http-status';
import { UserService } from '#app/user/user.service';
import { TokenService } from '#app/token/token.service';
import ApiError from '#core/router/ApiError';
import { TokenType } from '#generated/prisma/client.js';
import { SessionService } from '#app/session/session.service';
import {
  isPasswordMatch,
  passwordNeedsRehash,
  simulatePasswordMatch,
} from '#core/encryption';
import { BaseService } from '#core/base/BaseService';
import { inject, injectable } from 'inversify';
import { PasskeyService } from '#app/passkey/passkey.service';
import {
  ConfirmEmailChangeMessage,
  EmailChangeRequestedMessage,
  ResetPasswordMessage,
  SecurityNoticeMessage,
} from '#app/auth/auth.messages';
import type { User } from '#generated/prisma/client.js';
import type { AuthenticationResponseJSON } from '@simplewebauthn/server';

// Per-account throttling: the IP limiter does little against credential
// stuffing spread over many addresses. Past the free attempts, each failure
// locks password sign-in for twice as long, up to an hour.
const FREE_LOGIN_ATTEMPTS = 5;
const LOGIN_BASE_DELAY_MS = 60 * 1000;
const LOGIN_MAX_DELAY_MS = 60 * 60 * 1000;

const invalidCredentials = () =>
  new ApiError(httpStatus.BAD_REQUEST, 'Incorrect email or password.');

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

    if (!user) {
      await simulatePasswordMatch(password);
      throw invalidCredentials();
    }

    if (user.loginLockedUntil && user.loginLockedUntil > new Date()) {
      throw new ApiError(
        httpStatus.TOO_MANY_REQUESTS,
        'Too many failed sign-in attempts. Try again later.',
      );
    }

    if (!(await isPasswordMatch(password, user.password))) {
      await this.registerFailedLogin(user.id);
      throw invalidCredentials();
    }

    if (user.failedLoginAttempts > 0 || user.loginLockedUntil) {
      await this.userService.clearFailedLogins(user.id);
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

    const updated = await this.userService.updateUserById(user.id, {
      password,
      emailVerified: true,
    });
    await this.userService.clearFailedLogins(user.id);
    await SecurityNoticeMessage.enqueue({
      user: updated,
      notice: 'passwordChanged',
    });

    await this.revokeAllUserTokens(user.id);
  }

  private async registerFailedLogin(userId: string): Promise<void> {
    const failures = await this.userService.countFailedLogin(userId);

    const excess = failures - FREE_LOGIN_ATTEMPTS;
    if (excess < 0) {
      return;
    }

    const delay = Math.min(
      LOGIN_BASE_DELAY_MS * 2 ** excess,
      LOGIN_MAX_DELAY_MS,
    );
    await this.userService.lockLogin(userId, new Date(Date.now() + delay));
  }

  /**
   * The address changes only once the new one is confirmed; the old one
   * gets a link to undo it.
   */
  async requestEmailChange(user: User, email: string): Promise<void> {
    if (await this.userService.getUserByEmail(email)) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Email already taken');
    }

    const changeToken = await this.tokenService.generateChangeEmailToken(
      user.id,
      email,
    );
    const revertToken = await this.tokenService.generateRevertEmailChangeToken(
      user.id,
      user.email,
    );

    await ConfirmEmailChangeMessage.enqueue({
      user,
      email,
      token: changeToken,
    });
    await EmailChangeRequestedMessage.enqueue({
      user,
      email,
      token: revertToken,
    });
  }

  /** Other devices are signed out; the one confirming, if any, stays. */
  async confirmEmailChange(
    token: string,
    currentSessionId?: string,
  ): Promise<void> {
    const { userId, email } = await this.tokenService.consumeEmailChangeToken(
      token,
      'CHANGE_EMAIL',
    );

    await this.userService.updateUserById(userId, {
      email,
      emailVerified: true,
    });
    await this.sessionService.revokeUserSessions(userId, currentSessionId);
  }

  /**
   * Restores the old address, signs out everywhere, voids every emailed link
   * (a pending change too) and mails a link for a new password: whoever made
   * the change knew it.
   */
  async revertEmailChange(token: string): Promise<void> {
    const { userId, email } = await this.tokenService.consumeEmailChangeToken(
      token,
      'REVERT_EMAIL_CHANGE',
    );

    const user = await this.userService.updateUserById(userId, {
      email,
      emailVerified: true,
    });
    await this.revokeAllUserTokens(userId);

    const resetToken =
      await this.tokenService.generateResetPasswordToken(userId);
    if (resetToken) {
      await ResetPasswordMessage.enqueue({ user, token: resetToken });
    }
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
