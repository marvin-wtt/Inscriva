import type { Prisma } from '#generated/prisma/client.js';
import { isEncrypted } from '#core/encryption';
import { encryptTotpSecret } from '#app/totp/totp.secret';

// Encrypts the TOTP seeds stored in plain text before this release.
export async function up(tx: Prisma.TransactionClient): Promise<void> {
  const rows = await tx.userTwoFactor.findMany({
    select: { userId: true, secret: true },
  });
  const plain = rows.filter((row) => !isEncrypted(row.secret));
  if (plain.length === 0) {
    return;
  }

  const masterSecret = process.env.TOTP_RECOVERY_CODE_SECRET;
  if (!masterSecret) {
    throw new Error('TOTP_RECOVERY_CODE_SECRET is required');
  }

  for (const { userId, secret } of plain) {
    await tx.userTwoFactor.update({
      where: { userId },
      data: { secret: encryptTotpSecret(secret, masterSecret) },
    });
  }
}
