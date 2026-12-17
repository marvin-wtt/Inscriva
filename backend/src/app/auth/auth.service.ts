import httpStatus from 'http-status';
import { UserService } from '#app/user/user.service';
import { TokenService } from '#app/token/token.service';
import ApiError from '#core/router/ApiError';
import { TokenType } from '#generated/prisma/client.js';
import { SessionService } from '#app/session/session.service';
import {
  hashToken,
  isPasswordMatch,
  passwordNeedsRehash,
  simulatePasswordMatch,
} from '#core/encryption';
import { AttemptLimit } from '#core/rate-limit/attempt-limit';
import { BaseService } from '#core/base/BaseService';
import { inject, injectable } from 'inversify';
import { PasskeyService } from '#app/passkey/passkey.service';
import {
  ConfirmEmailChangeMessage,
  SecurityNoticeMessage,
} from '#app/auth/auth.messages';
import type { User } from '#generated/prisma/client.js';
import type { AuthenticationResponseJSON } from '@simplewebauthn/server';

// Per address, as the IP limiter does little against guesses spread over many
// IPs. Counted alike whether an account exists, so a lock reveals nothing, and
// shared by every password check of the account.
const loginAttempts = new AttemptLimit('Login', {
  limit: 5,
  windowMs: 15 * 60 * 1000,
  message: 'Too many failed sign-in attempts. Try again later.',
});

/** One key per address however it is written, without storing the address. */
export const addressKey = (email: string) =>
  hashToken(email.trim().toLowerCase());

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
    const key = addressKey(email);
    await loginAttempts.attempt(key);

    const user = await this.userService.getUserByEmail(email);

    if (!user) {
      await simulatePasswordMatch(password);
      throw invalidCredentials();
    }

    if (!(await isPasswordMatch(password, user.password))) {
      throw invalidCredentials();
    }

    await loginAttempts.reset(key);

    if (passwordNeedsRehash(user.password)) {
      await this.userService.updateUserById(user.id, { password });
    }

    if (user.locked) {
      throw new ApiError(httpStatus.FORBIDDEN, 'Account is locked');
    }

    return user;
  }

  /** For a signed-in user confirming who they are. */
  async verifyPassword(user: User, password: string): Promise<void> {
    const key = addressKey(user.email);
    await loginAttempts.attempt(key);

    if (!(await isPasswordMatch(password, user.password))) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid password');
    }

    await loginAttempts.reset(key);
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
    await loginAttempts.reset(addressKey(user.email));
    await SecurityNoticeMessage.enqueue({
      user: updated,
      notice: 'passwordChanged',
    });

    await this.revokeAllUserTokens(user.id);
  }

  /**
   * The address changes only once the new one is confirmed. Whether another
   * account uses it is checked then, so the answer here reveals nothing.
   */
  async requestEmailChange(user: User, email: string): Promise<void> {
    const token = await this.tokenService.generateChangeEmailToken(
      user.id,
      email,
    );
    await ConfirmEmailChangeMessage.enqueue({ user, email, token });
  }

  /**
   * Other devices are signed out and links mailed to the old address void;
   * the device confirming, if any, stays. The old address is told, in case it
   * wasn't the owner.
   */
  async confirmEmailChange(
    token: string,
    currentSessionId?: string,
  ): Promise<void> {
    const { userId, email } =
      await this.tokenService.consumeEmailChangeToken(token);
    const previous = await this.userService.getUserByIdOrFail(userId);

    await this.userService.updateUserById(userId, {
      email,
      emailVerified: true,
    });
    await this.revokeAllUserTokens(userId, currentSessionId);
    await SecurityNoticeMessage.enqueue({
      user: previous,
      notice: 'emailChanged',
      email,
    });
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
