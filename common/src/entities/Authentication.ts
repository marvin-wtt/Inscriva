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

/**
 * A role's data needs a session that signed in or confirmed with a second
 * factor; confirming with one (`POST /auth/confirm`) upgrades it.
 */
export const SECOND_FACTOR_REQUIRED = 'SECOND_FACTOR_REQUIRED';

/** The grace period ended: the user must set up a second factor first. */
export const SECOND_FACTOR_SETUP_REQUIRED = 'SECOND_FACTOR_SETUP_REQUIRED';

/** A user with passkeys but no authenticator app confirms with a passkey. */
export const PASSKEY_REQUIRED = 'PASSKEY_REQUIRED';

/** Password (plus a TOTP or recovery code when enabled) or a passkey. */
export type AuthConfirmData =
  { password: string; otp?: string } | { response: PasskeyCeremonyJSON };

export interface LoginData {
  email: string;
  password: string;
  remember: boolean;
}
