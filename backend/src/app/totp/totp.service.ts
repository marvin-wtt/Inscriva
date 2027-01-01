import type { User, UserTwoFactor } from '#core/database/models';
import { or } from '@prisma/orm-postgres/orm-client';
import * as OTPAuth from 'otpauth';
import { decryptTotpSecret, encryptTotpSecret } from './totp.secret.js';
import { type AppConfig } from '#config';
import ApiError from '#core/router/ApiError';
import httpStatus from 'http-status';
import { found } from '#core/database/found';
import { models } from '#core/database/orm.client';
import { inject, injectable } from 'inversify';
import { Config } from '#core/ioc/decorators.js';
import { RecoveryCodeService } from '#app/recoveryCode/recovery-code.service';

// Per-account throttling (RFC 6238 §5.2): the IP rate limiter alone still
// allows enough guesses per day to brute-force a 6-digit code from a botnet.
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

@injectable()
export class TotpService {
  constructor(
    @Config() private readonly config: AppConfig,
    @inject(RecoveryCodeService)
    private readonly recoveryCodeService: RecoveryCodeService,
  ) {}

  async isTwoFactorEnabled(userId: string): Promise<boolean> {
    const twoFactor = await models()
      .UserTwoFactor.select('confirmedAt')
      .first({ userId });

    return twoFactor?.confirmedAt != null;
  }

  async generateTOTP(user: User) {
    const existing = await models().UserTwoFactor.first({ userId: user.id });

    // Prevent reset
    if (existing?.confirmedAt) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        'Two factor authentication already enabled.',
      );
    }

    const secret = new OTPAuth.Secret();

    const totp = new OTPAuth.TOTP({
      issuer: this.config.appName,
      label: user.email,
      secret,
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
    });

    const stored = encryptTotpSecret(
      secret.base32,
      this.config.totp.recoveryCodeSecret,
    );

    await models().UserTwoFactor.upsert({
      create: {
        userId: user.id,
        secret: stored,
      },
      update: {
        secret: stored,
        confirmedAt: null,
        failedAttempts: 0,
        lockedUntil: null,
      },
    });

    // Generate the URL
    return {
      url: totp.toString(),
      secret: secret.base32,
    };
  }

  async validateTOTP(userId: string, token: string) {
    const twoFactor = await this.getTwoFactorOrFail(userId);

    // Once confirmed, codes are checked only by verifyTwoFactor, which locks out
    if (twoFactor.confirmedAt) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        'Two factor authentication already enabled.',
      );
    }

    if (!(await this.acceptTOTP(twoFactor, token))) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid TOTP');
    }

    found(
      await models()
        .UserTwoFactor.where({ userId })
        .updateFirst({ confirmedAt: new Date() }),
    );
  }

  async disableTOTP(userId: string) {
    await models().UserTwoFactor.where({ userId }).deleteAndCount();
    await this.recoveryCodeService.secondFactorRemoved(userId);
  }

  /**
   * Verify a login challenge that may be either a TOTP token or a recovery
   * code. Recovery codes are consumed on a successful match. Repeated
   * failures lock the account's second factor temporarily.
   */
  async verifyTwoFactor(userId: string, code: string): Promise<void> {
    const twoFactor = await this.getTwoFactorOrFail(userId);

    if (!twoFactor.confirmedAt) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        'Two factor authentication not enabled.',
      );
    }

    if (twoFactor.lockedUntil && twoFactor.lockedUntil > new Date()) {
      throw new ApiError(
        httpStatus.TOO_MANY_REQUESTS,
        'Too many failed two-factor attempts. Try again later.',
      );
    }

    const normalized = code.trim();

    // A 6-digit numeric value is a TOTP token; anything else is treated as a
    // recovery code.
    const valid = /^\d{6}$/.test(normalized)
      ? await this.acceptTOTP(twoFactor, normalized)
      : await this.recoveryCodeService.consume(userId, normalized);

    if (!valid) {
      await this.registerFailedAttempt(twoFactor);
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid TOTP');
    }

    if (twoFactor.failedAttempts > 0 || twoFactor.lockedUntil) {
      await models()
        .UserTwoFactor.where({ userId })
        .updateAndCount({ failedAttempts: 0, lockedUntil: null });
    }
  }

  private async getTwoFactorOrFail(userId: string): Promise<UserTwoFactor> {
    const twoFactor = await models().UserTwoFactor.first({ userId });

    if (!twoFactor) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'TOTP setup required');
    }

    return twoFactor;
  }

  /** Valid and not accepted before: each code works once (RFC 6238 §5.2). */
  private async acceptTOTP(
    twoFactor: UserTwoFactor,
    token: string,
  ): Promise<boolean> {
    const step = this.totpStep(twoFactor.secret, token);
    if (step === null) {
      return false;
    }

    // Conditional, so two requests racing with one code can't both pass
    const count = await models()
      .UserTwoFactor.where({ userId: twoFactor.userId })
      .where((row) => or(row.lastUsedStep.isNull(), row.lastUsedStep.lt(step)))
      .updateAndCount({ lastUsedStep: step });

    return count > 0;
  }

  // The time step the token belongs to, or null if it isn't valid
  private totpStep(storedSecret: string, token: string): number | null {
    const secret = decryptTotpSecret(
      storedSecret,
      this.config.totp.recoveryCodeSecret,
    );
    const totp = new OTPAuth.TOTP({
      secret: OTPAuth.Secret.fromBase32(secret),
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
    });

    const delta = totp.validate({ token, window: 1 });

    return delta === null ? null : totp.counter() + delta;
  }

  private async registerFailedAttempt(twoFactor: UserTwoFactor): Promise<void> {
    const account = models().UserTwoFactor.where({ userId: twoFactor.userId });
    const updated = found(
      await account.updateFirst((row, { fns }) => ({
        // Added by the database, so guesses sent at once each count.
        failedAttempts: fns.add(row.failedAttempts, 1),
      })),
    );

    if (updated.failedAttempts >= MAX_FAILED_ATTEMPTS) {
      await account.updateAndCount({
        failedAttempts: 0,
        lockedUntil: new Date(Date.now() + LOCKOUT_DURATION_MS),
      });
    }
  }
}
