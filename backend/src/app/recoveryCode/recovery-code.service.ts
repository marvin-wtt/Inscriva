import { createHmac, randomInt } from 'node:crypto';
import httpStatus from 'http-status';
import { injectable } from 'inversify';
import type { AppConfig } from '#config';
import ApiError from '#core/router/ApiError';
import { BaseService } from '#core/base/BaseService';
import { lockUntilCommit } from '#core/database/lock';
import { Config } from '#core/ioc/decorators';

const RECOVERY_CODE_COUNT = 10;
const RECOVERY_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Single-use codes that stand in for any second factor: the authenticator app
 * and passkeys alike. They exist while the user has a second factor.
 */
@injectable()
export class RecoveryCodeService extends BaseService {
  constructor(@Config() private readonly config: AppConfig) {
    super();
  }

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

    const replaced = await this.transaction(async (tx) => {
      await lockUntilCommit(tx, `recovery-codes:${userId}`);
      const previous = await tx.twoFactorRecoveryCode.deleteMany({
        where: { userId },
      });
      await tx.twoFactorRecoveryCode.createMany({
        data: codes.map((code) => ({ userId, code: this.hash(code) })),
      });

      return previous.count > 0;
    });

    return { codes, replaced };
  }

  /** Uses up the code; false when it is unknown or was used before. */
  async consume(userId: string, code: string): Promise<boolean> {
    // Conditional, so two requests racing with one code can't both pass
    const { count } = await this.prisma.twoFactorRecoveryCode.updateMany({
      where: { userId, code: this.hash(code), usedAt: null },
      data: { usedAt: new Date() },
    });

    return count > 0;
  }

  // With the last factor gone, the codes would stand in for nothing
  async secondFactorRemoved(userId: string): Promise<void> {
    if (await this.hasSecondFactor(userId)) {
      return;
    }

    await this.prisma.$transaction([
      this.prisma.twoFactorRecoveryCode.deleteMany({ where: { userId } }),
      // Nor can a session still count as having passed one
      this.prisma.session.updateMany({
        where: { userId },
        data: { secondFactor: false },
      }),
    ]);
  }

  private async hasSecondFactor(userId: string): Promise<boolean> {
    const [totp, passkeys] = await Promise.all([
      this.prisma.userTwoFactor.count({
        where: { userId, confirmedAt: { not: null } },
      }),
      this.prisma.userPasskey.count({ where: { userId } }),
    ]);

    return totp + passkeys > 0;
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
