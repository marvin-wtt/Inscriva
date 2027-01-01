import { createHmac, randomInt } from 'node:crypto';
import httpStatus from 'http-status';
import { injectable } from 'inversify';
import type { AppConfig } from '#config';
import ApiError from '#core/router/ApiError';
import { models, ormTransaction } from '#core/database/orm.client';
import { Config } from '#core/ioc/decorators';

const RECOVERY_CODE_COUNT = 10;
const RECOVERY_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Single-use codes that stand in for any second factor: the authenticator app
 * and passkeys alike. They exist while the user has a second factor.
 */
@injectable()
export class RecoveryCodeService {
  constructor(@Config() private readonly config: AppConfig) {}

  /**
   * Replaces the user's codes. Only the hashes are stored; the codes are
   * returned once and can't be shown again. `replaced` tells whether there
   * were codes before, used ones included.
   */
  async generate(
    userId: string,
  ): Promise<{ codes: string[]; replaced: boolean }> {
    if (!(await this.hasSecondFactor(userId))) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        'Set up a passkey or an authenticator app first',
      );
    }

    const codes = Array.from({ length: RECOVERY_CODE_COUNT }, generateCode);

    const previous = await ormTransaction(async () => {
      const count = await models()
        .TwoFactorRecoveryCode.where({ userId })
        .deleteAndCount();
      await models().TwoFactorRecoveryCode.createAndCount(
        codes.map((code) => ({ userId, code: this.hash(code) })),
      );
      return count;
    });

    return { codes, replaced: previous > 0 };
  }

  /** Uses up the code; false when it is unknown or was used before. */
  async consume(userId: string, code: string): Promise<boolean> {
    // Conditional, so two requests racing with one code can't both pass
    const count = await models()
      .TwoFactorRecoveryCode.where({
        userId,
        code: this.hash(code),
        usedAt: null,
      })
      .updateAndCount({ usedAt: new Date() });

    return count > 0;
  }

  // With the last factor gone, the codes would stand in for nothing
  async secondFactorRemoved(userId: string): Promise<void> {
    if (await this.hasSecondFactor(userId)) {
      return;
    }

    await ormTransaction(async () => {
      await models().TwoFactorRecoveryCode.where({ userId }).deleteAndCount();
      // Nor can a session still count as having passed one
      await models()
        .Session.where({ userId })
        .updateAndCount({ secondFactor: false });
    });
  }

  private async hasSecondFactor(userId: string): Promise<boolean> {
    const [totp, passkey] = await Promise.all([
      models().UserTwoFactor.select('confirmedAt').first({ userId }),
      models().UserPasskey.select('id').where({ userId }).first(),
    ]);

    return totp?.confirmedAt != null || passkey !== null;
  }

  // Random 50-bit values, not passwords, so a fast keyed hash suffices and
  // allows lookup. The key lives outside the database, so a leaked table
  // alone can't be brute-forced.
  private hash(code: string): string {
    return createHmac('sha256', this.config.totp.recoveryCodeSecret)
      .update(normalize(code))
      .digest('hex');
  }
}

function generateCode(): string {
  const half = () =>
    Array.from(
      { length: 5 },
      () => RECOVERY_CODE_ALPHABET[randomInt(RECOVERY_CODE_ALPHABET.length)],
    ).join('');

  return `${half()}-${half()}`;
}

// Codes match however they were typed: dashes, spaces, lower case
function normalize(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '');
}
