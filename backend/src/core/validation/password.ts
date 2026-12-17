import { readFileSync } from 'node:fs';
import type { z } from 'zod';
import config from '#config';
import {
  isPasswordFromContext as isFromContext,
  PASSWORD_MIN_LENGTH,
  type PasswordContext,
} from '@inscriva/common/domain/password';
import { appPath } from '#utils/paths';

export type { PasswordContext };

export const PASSWORD_FROM_CONTEXT_MESSAGE =
  'The password must not contain your name, your email address or the app name';

export function isPasswordFromContext(
  password: string,
  context: Omit<PasswordContext, 'appName'>,
): boolean {
  return isFromContext(password, { ...context, appName: config.appName });
}

export const PASSWORD_TOO_COMMON_MESSAGE =
  'The password is one of the most commonly used passwords';

// The NCSC's 100k most used passwords (SecLists, resources/README.md).
// Shorter ones fail the length check anyway.
let commonPasswords: Set<string> | undefined;

function loadCommonPasswords(): Set<string> {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- a fixed path
  const list = readFileSync(
    appPath('resources', 'common-passwords.txt'),
    'utf8',
  );

  return new Set(
    list
      .split(/\r?\n/)
      .filter((password) => password.length >= PASSWORD_MIN_LENGTH)
      .map((password) => password.toLowerCase()),
  );
}

/** Whether the password is on the common password list, ignoring case. */
export function isCommonPassword(password: string): boolean {
  commonPasswords ??= loadCommonPasswords();

  return commonPasswords.has(password.toLowerCase());
}

/** For `.superRefine()` on a body that carries a new password. */
export function refinePasswordContext(
  body: Omit<PasswordContext, 'appName'> & { password?: string | undefined },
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
