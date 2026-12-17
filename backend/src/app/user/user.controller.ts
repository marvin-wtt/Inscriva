import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';
import { EMAIL_TAKEN } from '@inscriva/common/entities';
import { AuthService } from '#app/auth/auth.service';
import { UserService } from './user.service.js';
import { UserResource } from './user.resource.js';
import validator from './user.validation.js';
import { type Request, type Response } from 'express';
import { BaseController } from '#core/base/BaseController';
import { inject, injectable } from 'inversify';

@injectable()
export class UserController extends BaseController {
  constructor(
    @inject(AuthService) private readonly authService: AuthService,
    @inject(UserService) private readonly userService: UserService,
  ) {
    super();
  }

  async index(req: Request, res: Response) {
    const { query } = await req.validate(validator.index);

    const { users, nextCursor, limit, total } =
      await this.userService.queryUsers(
        {
          search: query.search,
          name: query.name,
          email: query.email,
          role: query.role,
          status: query.status,
        },
        {
          cursor: query.cursor,
          limit: query.limit,
          sortBy: query.sortBy,
          sortType: query.sortType,
        },
      );

    res.resource(
      UserResource.collection(users).withCursor(nextCursor, limit, total),
    );
  }

  show(req: Request, res: Response) {
    const user = req.modelOrFail('user');

    res.resource(new UserResource(user));
  }

  async store(req: Request, res: Response) {
    const {
      body: { email, password, name, role, locale, locked },
    } = await req.validate(validator.store);

    const user = await this.userService.createUser({
      name,
      email,
      password,
      role,
      locale,
      locked,
    });

    res.status(httpStatus.CREATED).resource(new UserResource(user));
  }

  async update(req: Request, res: Response) {
    const {
      params: { userId },
      body: { email, password, name, role, locale, locked, emailVerified },
    } = await req.validate(validator.update);

    // Admins see every account, so a taken address is no secret to them
    const owner =
      email === undefined ? null : await this.userService.getUserByEmail(email);
    if (owner && owner.id !== userId) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Email already taken', {
        code: EMAIL_TAKEN,
      });
    }

    if (password || locked) {
      await this.authService.revokeAllUserTokens(userId);
    }

    const user = await this.userService.updateUserById(userId, {
      name,
      password,
      role,
      locale,
      locked,
      emailVerified,
    });

    // As for the user's own change: it applies once confirmed from the new
    // address, since invitations bind to it
    if (email !== undefined && email !== user.email) {
      await this.authService.requestEmailChange(user, email);
    }

    res.resource(new UserResource(user));
  }

  async destroy(req: Request, res: Response) {
    const {
      params: { userId },
    } = await req.validate(validator.destroy);

    await this.userService.deleteUserById(userId);

    res.sendStatus(httpStatus.NO_CONTENT);
  }

  async resetTwoFactor(req: Request, res: Response) {
    const {
      params: { userId },
    } = await req.validate(validator.resetTwoFactor);

    const user = await this.userService.resetTwoFactorById(userId);

    res.resource(new UserResource(user));
  }
}
