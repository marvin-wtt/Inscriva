# Authentication & Session Security — Plan

> Status: A–F implemented on `feat/passkey`; G open. Written alongside [passkeys](passkeys.md)
> (review of 15.12.2026). Sections A–F ship as one PR with one commit per
> section; G is a separate PR.

How sign-in, sessions and account changes should be hardened. The app holds
registrants' personal data, often of minors, so a taken-over manager account is
a data breach. Each section names the gap in today's code, then the change.

## What already holds

- Auth cookies are `httpOnly`, `SameSite=Strict`, `Secure` and `__Host-` on
  HTTPS; tokens never reach `localStorage`
- Double-submit CSRF, with the exemption limited to non-`web` clients and
  webhooks
- helmet with a CSP, `trust proxy` restricted, request logs without query
  strings, Sentry with an allowlist of headers
- Passwords hashed with argon2 (bcrypt rehashed on login); recovery codes HMAC'd
- TOTP has a per-account lockout (5 failures → 15 minutes)
- A password reset or password change revokes all refresh tokens
- Administrators need 2FA for their role to grant anything
  ([admin access](admin-access.md))

## A. Opaque sessions instead of JWT access + refresh tokens

> Implemented. Emailed links carry 32 random bytes; `tokens.token_hash` keeps
> their SHA-256, and a change of address keeps the new one in `tokens.email`.
> The `scope` and `clientId` fields come with G.

**Gap.** `core/passport.ts` verifies the access JWT's signature and expiry, then
loads the user by `sub`. No access-token record exists, so after logout, lock or
password change a copied access token keeps working for up to 30 minutes, and
`locked` is not checked on that path. With "remember me", every refresh issues a
fresh 30-day token, so a session never ends; the used token is deleted, so a
stolen one can't be told apart from the real client. Without "remember me" there
is no refresh token and the session ends after exactly 30 minutes, even while
active. Refresh tokens are stored in plain text.

JWT's one advantage — verifying without the database — is unused: every request
already loads the user.

**Change.** One opaque session token per sign-in: 32 random bytes, base64url,
stored only as `SHA-256(token)`. Each request looks up session + user in one
query, the same cost as today's user lookup.

| Field             | Purpose                                                  |
| ----------------- | -------------------------------------------------------- |
| `tokenHash`       | unique lookup key                                        |
| `userId`          |                                                          |
| `startedAt`       | absolute limit                                           |
| `lastUsedAt`      | idle limit; written at most once a minute                |
| `authenticatedAt` | recent-authentication step (B)                           |
| `remember`        | which limits apply                                       |
| `scope`           | `null` = full access; OAuth clients get a narrow one (G) |
| `clientId`        | set for OAuth sessions (G)                               |
| `userAgent`       | coarse device label for the session list; no IP          |

| Limit    | Remember me | Otherwise  | OAuth (G)  |
| -------- | ----------- | ---------- | ---------- |
| Idle     | 14 days     | 30 minutes | —          |
| Absolute | 30 days     | 12 hours   | 10 minutes |

- Limits configurable through env, replacing `TOKEN_EXPIRATION_ACCESS` /
  `_REFRESH`. A session past either limit is rejected and deleted; a croner job
  purges the rest
- Revocation is deleting the row: logout deletes one, lock / password change /
  password reset / "sign out everywhere" delete all of the user's
- The session middleware rejects `locked` users
- Web: the token sits in the existing `httpOnly` access cookie (session cookie
  without "remember me", persistent with it). Other clients send it as
  `Authorization: Bearer`
- Removed: `/auth/refresh-tokens`, `TokenType.ACCESS` / `REFRESH`, the
  frontend's refresh logic (`auth-store.ts`, `AuthService.ts`, the refresh step in
  `realtime-store.ts`); a 401 means "signed out"
- Settings page lists active sessions (device label, started, last used) with
  "sign out" each and "sign out everywhere"
- Deploy signs everyone out once; acceptable, noted in the release notes

The purpose tokens stay in `TokenService`, all opaque and stored hashed:
the emailed ones (reset password, verify email, change email) and the two
sign-in step tokens, which last 5 minutes — the TOTP step after a correct
password (`/auth/verify-otp`), consumed once its code is accepted, and the
resend-verification token of an unverified login
(`/auth/send-verification-email`), which stays valid so the mail can be sent
again. No JWT is left, and with it `JWT_SECRET` is gone: a leaked secret can no
longer stand in for the password step.

## B. Recent-authentication step

> Implemented. The confirm dialog offers a passkey, the password with a code
> from the app, or the password with a recovery code.

**Gap.** The checks before sensitive actions don't match:

| Action                             | Today            |
| ---------------------------------- | ---------------- |
| Delete account (`DELETE /profile`) | nothing          |
| Change email or password           | password, no OTP |
| TOTP disable, recovery codes       | password + OTP   |
| Add/delete passkey                 | password + OTP   |

**Change.** `POST /auth/confirm` accepts password + OTP (when TOTP is on) or a
passkey assertion and sets `Session.authenticatedAt`. One middleware,
`recentAuth()`, requires it within the last 10 minutes on every action above and
answers `RECENT_AUTH_REQUIRED` otherwise, which the frontend turns into the
confirm dialog and retries. Passkey users confirm with a passkey instead of
typing their password. Sign-in itself sets `authenticatedAt`.

## C. TOTP secret at rest

**Gap.** `user_two_factor.secret` stores the TOTP seed in plain text; a dump or
backup yields working second factors.

> Implemented.

**Change.** AES-256-GCM (`#core/encryption`) under a key derived with HKDF from
`TOTP_RECOVERY_CODE_SECRET`, so no new required setting; a data migration
encrypts existing rows. Rotating the secret already invalidates recovery codes,
so tying the seeds to it loses nothing. Passkey public keys and challenges are
not secret and stay as they are.

## D. Second factor required by default

Nearly every part of the app can show registrants' personal data, so every
account needs a strong second factor.

- **A passkey counts as a second factor**, like confirmed TOTP. One helper,
  `hasSecondFactor(user)`, replaces the TOTP-only check in the administrator
  guard ([admin access](admin-access.md)) and is used here
- **Passkeys first**, for non-technical users: the setup prompt leads with
  "Secure your account with your fingerprint or face"; the authenticator app is
  the secondary option. After a password sign-in, browsers that support it get
  a passkey created automatically ([passkeys](passkeys.md), phase 3)
- **Enforced by `auth()`** on every route, so a new route is covered without
  thinking about it. Only what it takes to set one up opts out with
  `auth({ secondFactor: 'setup' })`: profile, TOTP, passkeys, recovery codes
  and sessions. A user who has one but signed in with the password alone gets
  less: `auth({ secondFactor: 'confirm' })` lets them reach only `GET /profile`
  and `/auth/confirm`. The frontend shows the setup screen on every page but
  account settings
- **No grace period**, for new and existing accounts alike: the setup comes
  right after the next sign-in, in one go. A grace period (30 days from the
  first visit, with a banner) was built and dropped. No organization opt-in
- **Recovery:** recovery codes, a nudge to add a second passkey, and a system
  administrator reset (`resetTwoFactorById`, extended to passkeys) — logged, with
  an identity check. Never by email alone

> The requirement is on the **session**, not only the user. A passkey-only user can still sign in with a
> password, so "the user has a passkey" alone would let a stolen password
> through. `Session.secondFactor` is set by a passkey or TOTP sign-in, by
> `POST /auth/confirm` with the second factor, and by setting up the first
> factor. `auth()` (and the role guards, for routes without it) answer
> `SECOND_FACTOR_REQUIRED` for a user with a factor and a session without it
> (the frontend opens the confirm dialog and retries), and
> `SECOND_FACTOR_SETUP_REQUIRED` for a user without one. `recentAuth()` and
> `POST /auth/confirm` also demand the factor when the user has one: a password
> alone could otherwise add an attacker's passkey.
>
> Recovery codes belong to the user, not the app: the first passkey or app
> comes with ten of them, and they go with the last factor. A passkey-only user
> who signed in with the password confirms with a recovery code in place of
> the passkey. Codes are 50 random bits, so only the IP limiter throttles them;
> the app's six-digit codes keep their per-account lock.

## E. Login hardening

- **Per-address throttling for password login**. The IP limiter (15
  failures/minute) does little against distributed credential stuffing
- **No timing difference for unknown emails:** verify against a dummy argon2
  hash when the user doesn't exist
- **No enumeration on register:** for a taken email, return the normal response
  and mail the address owner instead of "Email already taken"
- **TOTP replay:** store the last accepted time step and reject codes at or
  before it (the window currently accepts one code for ~90 s)
- **Weak passwords:** no strength estimator and no external breach API.
  Following NIST SP 800-63B: 8 to 128 characters (the 72-character maximum is a
  bcrypt leftover; passwords are hashed with argon2), no composition rules, and
  no passwords built from the context: the email address, its local part, the
  user's name or the app name. New passwords on the NCSC's list of the 100,000
  most used ones (from SecLists, bundled in `backend/resources`) are refused,
  ignoring case; existing ones still sign in

> Implemented. Five failed password sign-ins for an address lock it for the
> rest of a 15-minute window; a successful sign-in or password reset clears it.
> The failures are counted per address, not per user (`AttemptLimit` in
> `#core/rate-limit`, in the limiters' store), so an unknown address locks just
> like an existing one and the 429 reveals nothing. Each attempt is counted
> before the password is checked, so concurrent guesses can't slip under the
> limit, and `POST /auth/confirm` draws on the same budget. Passkey sign-in
> stays open during a lock. Turned off with the other limiters by
> `RATE_LIMIT_DISABLED`.
>
> No session is created or accepted for an unverified address, whatever the
> sign-in method: invitations bind to the address, so the user must have
> proven they can read it (`sendAuthResponse`, `SessionService.authenticate`).
> Registering a taken address mails its owner (`AccountExistsMessage`), sharing one
> budget of five an hour per address with password reset and verification
> mails, so they can't be combined to flood an inbox; an email change to one
> is accepted and refused only on confirmation, which only the inbox's owner
> sees (`EMAIL_TAKEN`). An administrator's change of a user's address takes the
> same confirmation, and administrators can clear "verified" but never set it. The
> context check runs in the validation of every body with a new password, and
> in the profile controller against the stored name and email.

## F. Account changes and notifications

- **Email change** applies only after the new address is confirmed; the old
  address then gets a notice
- **Security notification emails** through the mail queue, always on: password
  changed, email changed, TOTP enabled/disabled, recovery codes
  replaced (not the first ones: they come with the first factor, which has its
  own notice), passkey added or removed

> Implemented. The new address travels signed inside the `CHANGE_EMAIL`
> token, so nothing is stored until it is confirmed. Notices:
> `SecurityNoticeMessage` with one variant per event. There is no undo link:
> changing the address takes the password and the second factor, so whoever
> did it could add their own factor too, and an undo wouldn't remove it. A
> hijacked account is recovered by an administrator resetting two-factor.

Not planned: emails or email codes per sign-in or per new device. Without a
long-lived device cookie every sign-in without "remember me" looks new, so they
turn into noise. Email codes are not offered as a second factor either: the
mailbox already resets the password, so password + emailed code is close to one
factor, and NIST SP 800-63B doesn't accept email as an out-of-band
authenticator.

## G. Sign-in for the desktop planning tool (separate PR)

**Today.** The planning tool, an Electron app, posts email + password (and the
TOTP code) to `/auth/login` with `X-Client-Type` and reads registrations once
with the bearer token. It handles the user's Inscriva password and can't use
passkeys.

**Change.** OAuth 2.0 authorization code + PKCE for native apps (RFC 8252,
RFC 7636):

1. The app starts a one-off listener on `http://127.0.0.1:<random port>` and
   opens the **system browser** — never an embedded window — at
   `/oauth/authorize?client_id=…&redirect_uri=…&code_challenge=…&state=…`
2. The user signs in on Inscriva as usual (password + 2FA or passkey) and
   confirms the requested access on a consent page
3. Inscriva redirects to `http://127.0.0.1:<port>/callback?code=…&state=…`
4. The app sends code + `code_verifier` to `POST /oauth/token` and receives a
   session token with the client's scope (A), valid for 10 minutes, no refresh

Server side:

- `OAuthClient` table: `clientId`, name, redirect URIs, allowed scopes. Public
  clients only — no secret, PKCE `S256` required
- Loopback redirect URIs match on scheme, host and path; any port is accepted
  (RFC 8252 §7.3)
- Authorization codes: single-use, 60 seconds, stored hashed, bound to client,
  redirect URI and code challenge
- Scope for the planning tool: read registrations of events the user may read;
  the guards check `Session.scope` before the role
- Only this flow — no full OAuth/OIDC server library (`oidc-provider` covers far
  more than needed)

Client side (Electron): `oauth4webapi` plus a small `node:http` listener,
`shell.openExternal` for the browser.

Once the tool uses it, password login with `X-Client-Type` can be retired. A
later PWA registers as its own client with an `https://` redirect URI; the
server side doesn't change.

## Order

1. Passkeys: open fixes ([passkeys](passkeys.md#open-fixes-review-of-15122026))
2. A — sessions
3. B — recent authentication (passkeys need it for add/delete)
4. C — TOTP encryption
5. Passkeys: frontend and E2E
6. D — second factor by default
7. E and F
8. G — separate PR, together with the planning tool update
