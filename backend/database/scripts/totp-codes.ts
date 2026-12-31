import * as OTPAuth from 'otpauth';
import prisma from '../client.js';
import { decryptTotpSecret } from '#app/totp/totp.secret';

// Prints the current TOTP code of every account with an authenticator app, for
// signing in during development. An optional argument filters by email.
async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to print TOTP codes in production');
  }
  const masterSecret = process.env.TOTP_RECOVERY_CODE_SECRET;
  if (!masterSecret) {
    throw new Error('TOTP_RECOVERY_CODE_SECRET is required');
  }

  const filter = process.argv[2];
  const rows = await prisma.userTwoFactor.findMany({
    where: {
      confirmedAt: { not: null },
      user: filter ? { email: { contains: filter } } : undefined,
    },
    select: { secret: true, user: { select: { email: true } } },
    orderBy: { user: { email: 'asc' } },
  });

  const now = Date.now();
  const remaining = 30 - (Math.floor(now / 1000) % 30);
  const width = Math.max(0, ...rows.map((row) => row.user.email.length));
  for (const { secret, user } of rows) {
    const totp = new OTPAuth.TOTP({
      secret: OTPAuth.Secret.fromBase32(
        decryptTotpSecret(secret, masterSecret),
      ),
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
    });
    console.log(
      `${user.email.padEnd(width)}  ${totp.generate({ timestamp: now })}`,
    );
  }
  console.log(
    rows.length > 0
      ? `\nValid for ${remaining}s`
      : 'No account with an authenticator app',
  );
}

main()
  .catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
