/**
 * The password policy (NIST SP 800-63B): a length range and no passwords built
 * from the account's context, but no composition rules. The backend enforces
 * it; the frontend shows the same checks while typing.
 */

export const PASSWORD_MIN_LENGTH = 8;
// argon2 has no 72-byte limit; 128 caps the hashing work
export const PASSWORD_MAX_LENGTH = 128;

/** The error code of a new password found on the common password list. */
export const PASSWORD_TOO_COMMON = 'PASSWORD_TOO_COMMON';

// Shorter words would reject too much by chance.
const MIN_WORD_LENGTH = 4;

export interface PasswordContext {
  email?: string | undefined;
  name?: string | undefined;
  appName?: string | undefined;
}

const normalize = (value: string) =>
  value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Whether the password contains the name, the email address or the app name. */
export function isPasswordFromContext(
  password: string,
  { email, name, appName }: PasswordContext,
): boolean {
  const words = [
    email,
    email?.split('@')[0],
    ...(name?.split(/\s+/) ?? []),
    appName,
  ];
  const normalized = normalize(password);

  return words.some((word) => {
    const normalizedWord = word ? normalize(word) : '';
    return (
      normalizedWord.length >= MIN_WORD_LENGTH &&
      normalized.includes(normalizedWord)
    );
  });
}
