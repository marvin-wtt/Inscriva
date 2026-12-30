import { randomBytes, timingSafeEqual } from 'node:crypto';
import httpStatus from 'http-status';
import type { User } from '#generated/prisma/client.js';
import ApiError from '#core/router/ApiError';
import { encryptPassword } from '#core/encryption';
import { models, ormTransaction } from '#core/database/orm.client';
import { injectable } from 'inversify';

@injectable()
export class SetupService {
  private token: string | undefined;

  /**
   * Issues the one-time token the setup endpoint requires, replacing any
   * earlier one. It lives only in this process's memory and is shown only in
   * its log, so only whoever operates the server can claim the instance.
   */
  issueToken(): string {
    this.token = randomBytes(18).toString('base64url');

    return this.token;
  }

  /**
   * The application requires setup until the first ADMIN user exists. Once an
   * admin is present, the setup endpoints are permanently closed.
   */
  async isSetupRequired(): Promise<boolean> {
    const admin = await models()
      .User.select('id')
      .where({ role: 'ADMIN' })
      .first();

    return admin === null;
  }

  async createInitialAdmin(data: {
    token: string;
    name: string;
    email: string;
    password: string;
    locale?: string;
  }): Promise<User> {
    // Claimed before the first await, so concurrent requests can't both use
    // it; given back when setup fails, so the operator can retry.
    const token = this.claimToken(data.token);
    try {
      return await this.createAdmin(data);
    } catch (error) {
      this.token ??= token;
      throw error;
    }
  }

  private claimToken(candidate: string): string {
    const token = this.token;
    if (token === undefined || !sameText(candidate, token)) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid setup token');
    }

    this.token = undefined;
    return token;
  }

  private async createAdmin(data: {
    name: string;
    email: string;
    password: string;
    locale?: string;
  }): Promise<User> {
    const password = await encryptPassword(data.password);

    return ormTransaction(async () => {
      if (!(await this.isSetupRequired())) {
        throw new ApiError(httpStatus.FORBIDDEN, 'Setup already completed');
      }

      const existing = await models().User.first({ email: data.email });
      if (existing) {
        throw new ApiError(httpStatus.BAD_REQUEST, 'Email already taken');
      }

      return models().User.create({
        name: data.name,
        email: data.email,
        password,
        role: 'ADMIN',
        emailVerified: true,
        locale: data.locale,
      });
    });
  }
}

function sameText(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);

  return left.length === right.length && timingSafeEqual(left, right);
}
