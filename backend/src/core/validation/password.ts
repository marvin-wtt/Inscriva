import type { z } from 'zod';
import config from '#config';

// NIST SP 800-63B: no composition rules, but no passwords built from the
// context. Shorter words would reject too much by chance.
const MIN_WORD_LENGTH = 4;

export const PASSWORD_FROM_CONTEXT_MESSAGE =
  'The password must not contain your name, your email address or the app name';

export interface PasswordContext {
  email?: string | undefined;
  name?: string | undefined;
}

const normalize = (value: string) =>
  value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

export function isPasswordFromContext(
  password: string,
  { email, name }: PasswordContext,
): boolean {
  const words = [
    email,
    email?.split('@')[0],
    ...(name?.split(/\s+/) ?? []),
    config.appName,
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

/** For `.superRefine()` on a body that carries a new password. */
export function refinePasswordContext(
  body: PasswordContext & { password?: string | undefined },
  ctx: z.RefinementCtx,
): void {
  if (body.password && isPasswordFromContext(body.password, body)) {
    ctx.addIssue({
      code: 'custom',
      path: ['password'],
      message: PASSWORD_FROM_CONTEXT_MESSAGE,
    });
  }
}
