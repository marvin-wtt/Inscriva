import type { z } from 'zod';
import config from '#config';
import {
  isPasswordFromContext as isFromContext,
  type PasswordContext,
} from '@inscriva/common/domain/password';

export type { PasswordContext };

export const PASSWORD_FROM_CONTEXT_MESSAGE =
  'The password must not contain your name, your email address or the app name';

export function isPasswordFromContext(
  password: string,
  context: Omit<PasswordContext, 'appName'>,
): boolean {
  return isFromContext(password, { ...context, appName: config.appName });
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
