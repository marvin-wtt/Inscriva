import { Strategy as AnonymousStrategy } from 'passport-anonymous';
import { Strategy } from 'passport-strategy';
import type { Request } from 'express';
import passport from 'passport';
import { SessionService } from '#app/session/session.service';
import { resolve } from '#core/ioc/container';
import { SESSION_COOKIE } from '#app/session/session.cookie';
import { getStringCookie } from '#core/auth/cookie';

const BEARER = /^Bearer\s+(\S+)$/i;

// The web client sends its session token as a cookie, other clients as a
// bearer token. Either way it is looked up in the database on every request.
function sessionToken(req: Request): string | null {
  const bearer = BEARER.exec(req.headers.authorization ?? '');

  return bearer?.[1] ?? getStringCookie(req, SESSION_COOKIE);
}

class SessionStrategy extends Strategy {
  name = 'session';

  override authenticate(req: Request) {
    const token = sessionToken(req);
    if (!token) {
      this.fail(401);
      return;
    }

    resolve(SessionService)
      .authenticate(token)
      .then((session) => {
        if (!session) {
          this.fail(401);
          return;
        }

        req.authSession = session;
        this.success(session.user);
      })
      .catch((error: unknown) => {
        this.error(error instanceof Error ? error : new Error(String(error)));
      });
  }
}

/** What `passport.authenticate()` in the API router picks from, by name. */
export function registerAuthStrategies() {
  passport.use(new SessionStrategy());
  passport.use(new AnonymousStrategy());
}
