import { z } from 'zod';

export const AuthEnvSchema = z.object({
  JWT_SECRET: z.string().describe('JWT secret key').readonly(),
  TOTP_RECOVERY_CODE_SECRET: z
    .string()
    .describe('HMAC key for hashing two-factor recovery codes')
    .readonly(),
  SESSION_IDLE_TIMEOUT: z.coerce
    .number()
    .int()
    .positive()
    .describe('Minutes without activity until a session ends')
    .default(30),
  SESSION_LIFETIME: z.coerce
    .number()
    .int()
    .positive()
    .describe('Hours until a session ends, however active')
    .default(12),
  SESSION_REMEMBER_IDLE_TIMEOUT: z.coerce
    .number()
    .int()
    .positive()
    .describe('Days without activity until a "remember me" session ends')
    .default(14),
  SESSION_REMEMBER_LIFETIME: z.coerce
    .number()
    .int()
    .positive()
    .describe('Days until a "remember me" session ends, however active')
    .default(30),
  TOKEN_EXPIRATION_RESET_PASSWORD: z.coerce
    .number()
    .int()
    .positive()
    .describe('Time in minutes until password reset token expires')
    .default(10),
  TOKEN_EXPIRATION_VERIFY_EMAIL: z.coerce
    .number()
    .int()
    .positive()
    .describe('Time in minutes until email verification token expires')
    .default(10),
  WEBAUTHN_RP_ID: z
    .string()
    .optional()
    .describe(
      'WebAuthn relying party ID that passkeys are bound to. Defaults to the ' +
        'APP_URL hostname. Changing it invalidates every registered passkey.',
    ),
  WEBAUTHN_RP_NAME: z
    .string()
    .optional()
    .describe(
      'Relying party name shown in passkey prompts. Defaults to APP_NAME.',
    ),
  WEBAUTHN_ORIGINS: z
    .string()
    .optional()
    .describe(
      'Comma-separated list of origins passkey ceremonies may come from. ' +
        'Defaults to the APP_URL origin; set it when the frontend is served ' +
        'elsewhere, such as the dev server.',
    )
    .meta({ examples: ['http://localhost:9000'] }),
});

interface WebauthnEnv {
  APP_URL: string;
  WEBAUTHN_RP_ID?: string | undefined;
  WEBAUTHN_ORIGINS?: string | undefined;
}

export function webauthnRpId(env: WebauthnEnv): string {
  return env.WEBAUTHN_RP_ID ?? new URL(env.APP_URL).hostname;
}

export function webauthnOrigins(env: WebauthnEnv): string[] {
  const origins = env.WEBAUTHN_ORIGINS?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return origins?.length ? origins : [new URL(env.APP_URL).origin];
}

// Browsers refuse a ceremony whose origin is not the RP ID or a subdomain of
// it, so such a setup would only fail later, on every passkey prompt.
export function refineWebauthn(env: WebauthnEnv, ctx: z.RefinementCtx): void {
  const rpId = webauthnRpId(env);

  for (const origin of webauthnOrigins(env)) {
    const url = URL.parse(origin);

    if (url?.origin !== origin) {
      ctx.addIssue({
        code: 'custom',
        path: ['WEBAUTHN_ORIGINS'],
        message: `"${origin}" is not an origin (scheme://host[:port]).`,
      });
      continue;
    }

    if (url.hostname !== rpId && !url.hostname.endsWith(`.${rpId}`)) {
      ctx.addIssue({
        code: 'custom',
        path: ['WEBAUTHN_RP_ID'],
        message: `"${rpId}" must be the host of "${origin}" or a parent domain of it.`,
      });
    }

    // WebAuthn only runs in secure contexts: https, or loopback over http.
    if (url.protocol !== 'https:' && !isLoopback(url.hostname)) {
      ctx.addIssue({
        code: 'custom',
        path: ['WEBAUTHN_ORIGINS'],
        message: `"${origin}" must use https unless it is localhost.`,
      });
    }
  }
}

function isLoopback(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]'
  );
}
