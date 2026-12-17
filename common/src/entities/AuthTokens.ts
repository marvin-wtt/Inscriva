export interface Token {
  token: string;
  expires: string;
}

/**
 * The session token, returned only to clients that don't use cookies. Its
 * `expires` is the idle limit at sign-in; using the session extends it.
 */
export interface AuthTokens {
  access: Token;
}
