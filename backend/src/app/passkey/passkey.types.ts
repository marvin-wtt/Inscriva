import type { UserPasskey } from '#generated/prisma/client';

export interface Passkey extends Omit<UserPasskey, 'publicKey'> {
  publicKey: Uint8Array;
}
