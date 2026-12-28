import { secureCookieName } from '#core/auth/cookie';

// `__Host-auth` over HTTPS: host-only, path `/`, never sent in the clear.
export const SESSION_COOKIE = secureCookieName('auth');
