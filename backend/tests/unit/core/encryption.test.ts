import { describe, expect, it } from 'vitest';
import bcrypt from 'bcryptjs';
import argon2 from 'argon2';
import {
  decrypt,
  deriveKey,
  encrypt,
  encryptPassword,
  isEncrypted,
  isPasswordMatch,
  passwordNeedsRehash,
} from '#core/encryption';

describe('encryptPassword', () => {
  it('produces an argon2 hash', async () => {
    const hash = await encryptPassword('Password1');

    expect(hash.startsWith('$argon2')).toBe(true);
  });
});

describe('isPasswordMatch', () => {
  it('matches a password against an argon2 hash', async () => {
    const hash = await argon2.hash('Password1');

    await expect(isPasswordMatch('Password1', hash)).resolves.toBe(true);
    await expect(isPasswordMatch('wrong', hash)).resolves.toBe(false);
  });

  it('matches a password against a legacy bcrypt hash', async () => {
    const hash = bcrypt.hashSync('Password1', 8);

    await expect(isPasswordMatch('Password1', hash)).resolves.toBe(true);
    await expect(isPasswordMatch('wrong', hash)).resolves.toBe(false);
  });
});

describe('passwordNeedsRehash', () => {
  it('returns true for a legacy bcrypt hash', () => {
    const hash = bcrypt.hashSync('Password1', 8);

    expect(passwordNeedsRehash(hash)).toBe(true);
  });

  it('returns false for an argon2 hash', async () => {
    const hash = await argon2.hash('Password1');

    expect(passwordNeedsRehash(hash)).toBe(false);
  });
});

describe('encrypt', () => {
  const key = deriveKey('master secret', 'test');

  it('round-trips through decrypt', () => {
    const value = encrypt('JBSWY3DPEHPK3PXP', key);

    expect(isEncrypted(value)).toBe(true);
    expect(value).not.toContain('JBSWY3DPEHPK3PXP');
    expect(decrypt(value, key)).toBe('JBSWY3DPEHPK3PXP');
  });

  it('never encrypts the same value the same way twice', () => {
    expect(encrypt('secret', key)).not.toBe(encrypt('secret', key));
  });

  it('refuses a value encrypted for another purpose', () => {
    const value = encrypt('secret', deriveKey('master secret', 'other'));

    expect(() => decrypt(value, key)).toThrow();
  });

  it('refuses a changed value', () => {
    const [version, iv, tag, ciphertext] = encrypt('secret', key).split('.');
    const flipped = Buffer.from(ciphertext!, 'base64url');
    flipped[0]! ^= 1;

    expect(() =>
      decrypt([version, iv, tag, flipped.toString('base64url')].join('.'), key),
    ).toThrow();
  });

  it('refuses plain text', () => {
    expect(isEncrypted('JBSWY3DPEHPK3PXP')).toBe(false);
    expect(() => decrypt('JBSWY3DPEHPK3PXP', key)).toThrow();
  });
});
