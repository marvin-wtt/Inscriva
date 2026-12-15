import { TokenService } from '#app/token/token.service';
import { UserService } from '#app/user/user.service';
import { AuthService } from '#app/auth/auth.service';
import httpStatus from 'http-status';
import { ProfileResource } from './profile.resource.js';
import validator from './profile.validation.js';
import ApiError from '#core/router/ApiError';
import { type Request, type Response } from 'express';
import { VerifyEmailMessage } from '#app/auth/auth.messages';
import { BaseController } from '#core/base/BaseController';
import { isPasswordMatch } from '#core/encryption';
import { inject, injectable } from 'inversify';
import { SESSION_COOKIE } from '#app/auth/auth.cookies';
import { secureCookieOptions } from '#core/auth/cookie';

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
      body: { name, email, password, currentPassword, locale },
    } = await req.validate(validator.update);
    const userId = req.authUserId();

    // Verify currentPassword matches
    if (currentPassword) {
      const user = await this.userService.getUserByIdOrFail(userId);
      const match = await isPasswordMatch(currentPassword, user.password);

      if (!match) {
        throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid password');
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

    // Sign out every other device; this one just proved the password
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
