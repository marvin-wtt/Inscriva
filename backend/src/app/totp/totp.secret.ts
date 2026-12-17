import { decrypt, deriveKey, encrypt } from '#core/encryption';

// TOTP seeds are stored encrypted, so a database dump or backup yields no
// working second factors. The key is derived from TOTP_RECOVERY_CODE_SECRET.
const PURPOSE = 'totp-secret';

export function encryptTotpSecret(secret: string, masterSecret: string) {
  return encrypt(secret, deriveKey(masterSecret, PURPOSE));
}

export function decryptTotpSecret(value: string, masterSecret: string) {
  return decrypt(value, deriveKey(masterSecret, PURPOSE));
}
