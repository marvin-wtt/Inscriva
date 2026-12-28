import { generalLimiter } from '#core/rate-limit/limiters';
import maintenance from '#core/router/maintenance.middleware';
import passport from 'passport';
import { authenticatedUserContext } from '#core/context/context.middleware';
import extensions from '#core/router/extension.middleware';
import { createRouter } from '#core/router/router';
import { csrfProtection } from '#core/auth/csrf.middleware';
import { sessionId } from '#core/auth/session.middleware';
import convertEmptyStringsToNull from '#core/router/string.middleware';

const router = createRouter()
  // global rate‐limit & maintenance‐mode
  .use(maintenance)
  .use(generalLimiter)

  // session management
  .use(sessionId)

  // custom request‐extensions
  .use(extensions)

  // authentication, by the strategies SessionModule registers
  .use(passport.authenticate(['session', 'anonymous'], { session: false }))

  // the authenticated user, for the audit log
  .use(authenticatedUserContext)

  // csrf protection
  .use(csrfProtection)

  // converters
  .use(convertEmptyStringsToNull);

export default router;
