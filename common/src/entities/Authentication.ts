import type { Profile } from './Profile.js';
import type { AuthTokens } from './AuthTokens.js';
import type { PasskeyCeremonyJSON } from './Passkey.js';

export interface Authentication {
  profile: Profile;
  /** Absent for the web client, which holds its session in a cookie. */
  tokens?: AuthTokens;
}

/**
 * The error code of a sensitive action that needs the user to confirm who
 * they are first (`POST /auth/confirm`), then be sent again.
 */
export const RECENT_AUTH_REQUIRED = 'RECENT_AUTH_REQUIRED';

/** Password (plus a TOTP or recovery code when enabled) or a passkey. */
export type AuthConfirmData =
  { password: string; otp?: string } | { response: PasskeyCeremonyJSON };

export interface LoginData {
  email: string;
  password: string;
  remember: boolean;
}
