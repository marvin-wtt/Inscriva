import type { Profile } from './Profile.js';
import type { AuthTokens } from './AuthTokens.js';

export interface Authentication {
  profile: Profile;
  /** Absent for the web client, which holds its session in a cookie. */
  tokens?: AuthTokens;
}

export interface LoginData {
  email: string;
  password: string;
  remember: boolean;
}
