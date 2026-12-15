import { TokenService } from '#app/token/token.service';
import { UserService } from '#app/user/user.service';
import { AuthService } from '#app/auth/auth.service';
import httpStatus from 'http-status';
import { ProfileResource } from './profile.resource.js';
import validator from './profile.validation.js';
import { type Request, type Response } from 'express';
import { VerifyEmailMessage } from '#app/auth/auth.messages';
import { BaseController } from '#core/base/BaseController';
import { assertRecentAuth } from '#core/auth/auth.middleware';
import { inject, injectable } from 'inversify';
import { SESSION_COOKIE } from '#app/auth/auth.cookies';
import { secureCookieOptions } from '#core/auth/cookie';
import ApiError from '#core/router/ApiError';
import {
  isPasswordFromContext,
  PASSWORD_FROM_CONTEXT_MESSAGE,
} from '#core/validation/password';

@injectable()
export class ProfileController extends BaseController {
  constructor(
    @inject(UserService) private readonly userService: UserService,
    @inject(AuthService) private readonly authService: AuthService,
    @inject(TokenService) private readonly tokenService: TokenService,
  ) {
    super();
  }

  async show(req: Request, res: Response) {
    const userId = req.authUserId();
    const user = await this.userService.getProfileUserById(userId);

    res.resource(new ProfileResource(user));
  }

  async deletionBlockers(req: Request, res: Response) {
    const blockers = await this.userService.getDeletionBlockers(
      req.authUserId(),
    );

    res.json({ data: blockers });
  }

  async update(req: Request, res: Response) {
    const {
      body: { name, email, password, locale },
    } = await req.validate(validator.update);
    const userId = req.authUserId();

    // How the account signs in; name and locale don't need it
    if (email !== undefined || password !== undefined) {
      assertRecentAuth(req);
    }

    if (password) {
      const current = await this.userService.getUserByIdOrFail(userId);
      const context = {
        email: email ?? current.email,
        name: name ?? current.name,
      };
      if (isPasswordFromContext(password, context)) {
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          PASSWORD_FROM_CONTEXT_MESSAGE,
        );
      }
    }

    // Mark email as unverified if it is updated
    const emailVerified = email !== undefined ? false : undefined;
    const user = await this.userService.updateUserById(userId, {
      name,
      email,
      password,
      locale,
      emailVerified,
    });

    // Sign out every other device; this one just confirmed it's the user
    if (password || email) {
      await this.authService.revokeAllUserTokens(userId, req.authSession?.id);
    }

    // Send email verification
    if (emailVerified === false) {
      const verifyEmailToken =
        await this.tokenService.generateVerifyEmailToken(user);

      await VerifyEmailMessage.enqueue({
        user,
        token: verifyEmailToken,
      });
    }

    const profileUser = await this.userService.getProfileUserById(userId);

    res.resource(new ProfileResource(profileUser));
  }

  async destroy(req: Request, res: Response) {
    const userId = req.authUserId();

    await this.userService.deleteUserById(userId);

    // The sessions went with the user; only the cookie is left
    res.clearCookie(SESSION_COOKIE, secureCookieOptions());

    res.status(httpStatus.NO_CONTENT).end();
  }
}
