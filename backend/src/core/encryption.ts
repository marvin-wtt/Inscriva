import bcrypt from 'bcryptjs';
import argon2 from 'argon2';
import {
  createCipheriv,
  createHash,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from 'node:crypto';

export const encryptPassword = async (password: string) => {
  return await argon2.hash(password);
};

export const isPasswordMatch = async (
  password: string,
  userPassword: string,
): Promise<boolean> => {
  if (isPasswordBcrypt(userPassword)) {
    return bcrypt.compare(password, userPassword);
  }

  return argon2.verify(userPassword, password);
};

let dummyHash: Promise<string> | undefined;

/** The work of a real check, so an unknown account answers just as slowly. */
export async function simulatePasswordMatch(password: string): Promise<void> {
  dummyHash ??= encryptPassword(randomBytes(16).toString('hex'));
  await argon2.verify(await dummyHash, password);
}

/** For random tokens, which need no slow hash: stored so it can be looked up. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function passwordNeedsRehash(userPassword: string): boolean {
  return isPasswordBcrypt(userPassword);
}

function isPasswordBcrypt(password: string): boolean {
  return password.startsWith('$2');
}

// Authenticated encryption for secrets the app must read back (unlike
// passwords): AES-256-GCM, stored as `v1.<iv>.<tag>.<ciphertext>`.
const CIPHER = 'aes-256-gcm';
const FORMAT_VERSION = 'v1';

/** A 256-bit key for one purpose, so one configured secret serves several. */
export function deriveKey(secret: string, purpose: string): Buffer {
  return Buffer.from(hkdfSync('sha256', secret, '', `inscriva:${purpose}`, 32));
}

export function encrypt(plaintext: string, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(CIPHER, key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);

  return [FORMAT_VERSION, iv, cipher.getAuthTag(), ciphertext]
    .map((part) =>
      typeof part === 'string' ? part : part.toString('base64url'),
    )
    .join('.');
}

/** Throws when the value was changed or encrypted with another key. */
export function decrypt(value: string, key: Buffer): string {
  const parts = value.split('.');
  if (parts.length !== 4 || parts[0] !== FORMAT_VERSION) {
    throw new Error('Not an encrypted value');
  }
  const [, iv, tag, ciphertext] = parts as [string, string, string, string];

  // Pinned, or a truncated tag would be accepted
  const decipher = createDecipheriv(CIPHER, key, Buffer.from(iv, 'base64url'), {
    authTagLength: 16,
  });
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));

  return Buffer.concat([
    decipher.update(Buffer.from(ciphertext, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
}

export function isEncrypted(value: string): boolean {
  return value.startsWith(`${FORMAT_VERSION}.`);
}
