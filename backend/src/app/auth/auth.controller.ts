import httpStatus from 'http-status';
import { addressKey, AuthService } from './auth.service.js';
import { AttemptLimit } from '#core/rate-limit/attempt-limit';
import { UserService } from '#app/user/user.service';
import { TokenService } from '#app/token/token.service';
import { type Request, type Response } from 'express';
import type { AppConfig } from '#config';
import ApiError from '#core/router/ApiError';
import authResource from './auth.resource.js';
import validator from './auth.validation.js';
import { TotpService } from '#app/totp/totp.service';
import { PasskeyService } from '#app/passkey/passkey.service';
import { PasskeyOptionsResource } from '#app/passkey/passkey.resource';
import type { User } from '#generated/prisma/client.js';
import {
  AccountExistsMessage,
  ResetPasswordMessage,
  VerifyEmailMessage,
} from '#app/auth/auth.messages';
import { BaseController } from '#core/base/BaseController';
import { inject, injectable } from 'inversify';
import { Config } from '#core/ioc/decorators';
import { secureCookieOptions } from '#core/auth/cookie';
import { SESSION_COOKIE } from '#app/auth/auth.cookies';
import { SessionService } from '#app/session/session.service';
import { RecoveryCodeService } from '#app/recoveryCode/recovery-code.service';
import { simulatePasswordMatch } from '#core/encryption';
import { PASSKEY_REQUIRED } from '@inscriva/common/entities';
import type { AuthenticationResponseJSON } from '@simplewebauthn/server';

// Registering a taken address mails its owner; once an hour, so it can't be
// used to flood their inbox
const accountExistsNotices = new AttemptLimit('AccountExists', {
  limit: 1,
  windowMs: 60 * 60 * 1000,
});

@injectable()
export class AuthController extends BaseController {
  constructor(
    @Config() private readonly config: AppConfig,
    @inject(AuthService) private readonly authService: AuthService,
    @inject(UserService) private readonly userService: UserService,
    @inject(TokenService) private readonly tokenService: TokenService,
    @inject(TotpService) private readonly totpService: TotpService,
    @inject(PasskeyService) private readonly passkeyService: PasskeyService,
    @inject(SessionService) private readonly sessionService: SessionService,
    @inject(RecoveryCodeService)
    private readonly recoveryCodeService: RecoveryCodeService,
  ) {
    super();
  }

  async register(req: Request, res: Response) {
    const {
      body: { name, email, password },
    } = await req.validate(validator.register);
    const locale = req.preferredLocale();

    const existing = await this.userService.getUserByEmail(email);
    if (existing) {
      // The same answer, and about as slow, as for a new account; the owner
      // learns of it by email instead
      await simulatePasswordMatch(password);
      if (await accountExistsNotices.allow(addressKey(email))) {
        await AccountExistsMessage.enqueue({ user: existing });
      }
      res.status(httpStatus.CREATED).json({ name, email, locale });
      return;
    }

    const user = await this.userService.createUser({
      name,
      email,
      password,
      locale,
    });

    const verifyEmailToken =
      await this.tokenService.generateVerifyEmailToken(user);
    await VerifyEmailMessage.enqueue({
      user,
      token: verifyEmailToken,
    });

    res.status(httpStatus.CREATED).json({
      name: user.name,
      email: user.email,
      locale: user.locale,
    });
  }

  async login(req: Request, res: Response) {
    const {
      body: { email, password, remember },
    } = await req.validate(validator.login);

    const user = await this.authService.loginWithEmailPassword(email, password);

    // Check if totp is required
    if (await this.totpService.isTwoFactorEnabled(user.id)) {
      const token = await this.tokenService.generateTotpToken(user);
      // Set auth header
      res.setHeader(
        'WWW-Authenticate',
        `OTP realm="${this.config.appName}", charset="UTF-8"`,
      );

      this.sendPartialAuthResponse(res, token, 'TOTP_REQUIRED');
      return;
    }

    await this.sendAuthResponse(req, res, user.id, remember, false);
  }

  async passkeyOptions(req: Request, res: Response) {
    const options = await this.passkeyService.generateAuthenticationOptions(
      req.sessionId,
    );

    res.resource(new PasskeyOptionsResource(options));
  }

  async loginWithPasskey(req: Request, res: Response) {
    const {
      body: { response, remember },
    } = await req.validate(validator.loginWithPasskey);

    const user = await this.authService.loginWithPasskey(
      response,
      req.sessionId,
    );

    // No TOTP step: the passkey required user verification (PIN or
    // biometric), so it already is a second factor.
    await this.sendAuthResponse(req, res, user.id, remember, true);
  }

  async verifyOTP(req: Request, res: Response) {
    const {
      body: { otp, token, remember },
    } = await req.validate(validator.verifyOTP);

    const { userId } = await this.tokenService.verifyTotpToken(token);
    await this.userService.getUserByIdOrFail(userId);
    await this.totpService.verifyTwoFactor(userId, otp);
    await this.tokenService.consumeTotpToken(token);

    await this.sendAuthResponse(req, res, userId, remember, true);
  }

  async confirmEmailChange(req: Request, res: Response) {
    const {
      body: { token },
    } = await req.validate(validator.emailChange);

    await this.authService.confirmEmailChange(token, req.authSession?.id);

    res.sendStatus(httpStatus.NO_CONTENT);
  }

  async confirmOptions(req: Request, res: Response) {
    const options = await this.passkeyService.generateConfirmationOptions(
      req.authUserId(),
    );

    res.resource(new PasskeyOptionsResource(options));
  }

  // Lets the session pass `recentAuth()` for the next ten minutes
  async confirm(req: Request, res: Response) {
    const { body } = await req.validate(validator.confirm);
    const userId = req.authUserId();

    const secondFactor =
      'response' in body
        ? await this.confirmWithPasskey(userId, body.response)
        : await this.confirmWithPassword(userId, body.password, body.otp);

    if (req.authSession) {
      await this.sessionService.markAuthenticated(
        req.authSession.id,
        secondFactor,
      );
    }

    res.sendStatus(httpStatus.NO_CONTENT);
  }

  // The passkey required user verification, so it stands for both factors
  private async confirmWithPasskey(
    userId: string,
    response: AuthenticationResponseJSON,
  ): Promise<true> {
    await this.passkeyService.verifyConfirmation(userId, response);
    return true;
  }

  /** Returns whether the user's second factor was used. */
  private async confirmWithPassword(
    userId: string,
    password: string,
    otp?: string,
  ): Promise<boolean> {
    const user = await this.userService.getUserByIdOrFail(userId);
    await this.authService.verifyPassword(user, password);

    const [totpEnabled, hasPasskeys] = await Promise.all([
      this.totpService.isTwoFactorEnabled(userId),
      this.passkeyService.hasPasskeys(userId),
    ]);

    if (totpEnabled) {
      if (!otp) {
        throw new ApiError(httpStatus.BAD_REQUEST, 'OTP required');
      }
      await this.totpService.verifyTwoFactor(userId, otp);
      return true;
    }

    if (!hasPasskeys) {
      return false;
    }

    // A password alone must not stand in for the passkey; a recovery code may
    if (!otp) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Passkey required', {
        code: PASSKEY_REQUIRED,
      });
    }
    if (!(await this.recoveryCodeService.consume(userId, otp))) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid recovery code');
    }

    return true;
  }

  async sendAuthResponse(
    req: Request,
    res: Response,
    userId: string,
    remember: boolean,
    secondFactor: boolean,
  ) {
    // Every sign-in ends here, so none gets past an unverified address:
    // invitations bind to it
    const account = await this.userService.getUserByIdOrFail(userId);
    if (!account.emailVerified) {
      await this.sendEmailNotVerifiedResponse(res, account);
      return;
    }

    const user =
      await this.userService.updateUserLastSeenByIdWithEvents(userId);

    const { token, session } = await this.sessionService.createSession(
      user.id,
      { remember, userAgent: req.get('user-agent'), secondFactor },
    );

    // The web client never sees the token: it lives in an httpOnly cookie,
    // kept across browser restarts only with "remember me".
    if (this.isWebClient(req)) {
      res.cookie(
        SESSION_COOKIE,
        token,
        secureCookieOptions(
          remember ? { expires: this.sessionService.endsAt(session) } : {},
        ),
      );
      res.json(authResource(user));
      return;
    }

    const expires = this.sessionService.expiresAt(session).toISOString();
    res.json(authResource(user, { token, expires }));
  }

  async sendEmailNotVerifiedResponse(res: Response, user: User) {
    const token = await this.tokenService.generateSendVerifyEmailToken(user);

    this.sendPartialAuthResponse(res, token, 'EMAIL_NOT_VERIFIED');
  }

  sendPartialAuthResponse(res: Response, token: string, type: string) {
    res.status(httpStatus.FORBIDDEN).send({
      status: 'PARTIAL_AUTH',
      partialAuthType: type,
      token,
    });
  }

  async logout(req: Request, res: Response) {
    if (req.authSession) {
      await this.authService.logout(req.authSession.id);
    }

    this.destroyAuthCookies(res);

    res.status(httpStatus.NO_CONTENT).send();
  }

  async forgotPassword(req: Request, res: Response) {
    const {
      body: { email },
    } = await req.validate(validator.forgotPassword);

    const user = await this.userService.getUserByEmail(email);
    if (!user) {
      // No not throw error so that it's not possible to check wherever a user
      //  exists by abusing this function.
      res.sendStatus(httpStatus.NO_CONTENT);
      return;
    }

    const token = await this.tokenService.generateResetPasswordToken(user.id);
    await ResetPasswordMessage.enqueue({ user, token });

    res.sendStatus(httpStatus.NO_CONTENT);
  }

  async resetPassword(req: Request, res: Response) {
    const {
      body: { password, token, email },
    } = await req.validate(validator.resetPassword);

    await this.authService.resetPassword(token, email, password);

    res.sendStatus(httpStatus.NO_CONTENT);
  }

  async sendVerificationEmail(req: Request, res: Response) {
    const {
      body: { token },
    } = await req.validate(validator.sendEmailVerification);

    const { userId } =
      await this.tokenService.verifySendVerifyEmailToken(token);
    const user = await this.userService.getUserByIdOrFail(userId);

    if (user.emailVerified) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Email already verified');
    }

    const verifyEmailToken =
      await this.tokenService.generateVerifyEmailToken(user);
    await VerifyEmailMessage.enqueue({
      user,
      token: verifyEmailToken,
    });

    res.sendStatus(httpStatus.NO_CONTENT);
  }

  async verifyEmail(req: Request, res: Response) {
    const {
      body: { token },
    } = await req.validate(validator.verifyEmail);

    await this.authService.verifyEmail(token);

    res.sendStatus(httpStatus.NO_CONTENT);
  }

  // A request belongs to the web client unless it explicitly identifies as a
  // different client type. Mirrors `isCsrfExempt` so cookie-setting and CSRF
  // exemption agree on what "web" means (a missing header counts as web).
  isWebClient(req: Request): boolean {
    const clientType = req.headers['x-client-type'];
    return typeof clientType !== 'string' || clientType === 'web';
  }

  destroyAuthCookies = (res: Response) => {
    res.clearCookie(SESSION_COOKIE, secureCookieOptions());
  };

  getCsrfToken(req: Request, res: Response) {
    if (!req.csrfToken) {
      throw new ApiError(
        httpStatus.INTERNAL_SERVER_ERROR,
        'Failed to generate CSRF Token',
      );
    }

    const csrfToken = req.csrfToken();

    res.json({ csrfToken });
  }
}
