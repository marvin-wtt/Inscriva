# Passkeys as an additional login

> Status: implemented on `feat/passkey`, open fixes included. Not done: the
> Signal API (see phase 3), the "save a passkey on this device too?" offer, and
> the notification emails (auth security, F). Part of the wider
> [auth security plan](auth-security.md).

Users can register passkeys (WebAuthn credentials) from their security settings
and sign in with one instead of password + TOTP. Passwords stay mandatory —
registration, reset-password and setup are unchanged.

## Open fixes (review of 15.12.2026)

All done.

1. **Done.** **Stale imports.** `@camp-registration/common`, `#utils/*` and
   `#middlewares/*` were renamed on `main` (`@inscriva/common`, `#core/...`);
   the backend typecheck fails.
2. **Done.** **Migration order.** `20261104120000_add_user_passkeys` sorts before
   migrations already on `main`. Unreleased, so it was folded into the branch's
   single `20261216120000_auth_security` migration.
3. **Done.** **Unthrottled login challenges.** `authLimiter` skips successful requests and
   `POST /auth/passkey/options` always succeeds, so every anonymous call writes a
   row unchecked. Give it a limiter that counts every request, and bind login
   challenges to the `session` cookie so a challenge is only accepted from the
   browser it was issued to.
4. **Done.** **User handle.** When the assertion carries `userHandle`, it must match the
   passkey's owner.
5. **Done.** **Cap passkeys per user** (~20), checked when issuing registration options.
6. **Done.** **Config correct by design.** Refuse to boot when `WEBAUTHN_RP_ID` is not the
   host or a registrable suffix of every `WEBAUTHN_ORIGINS` entry, or when a
   production origin is not `https:`.
7. **Done.** **Re-authentication** for add/delete moves to the shared recent-auth step
   ([auth security plan](auth-security.md#b-recent-authentication-step)), so a
   passkey can confirm a passkey change instead of only password + OTP.

## Decisions

1. **Library:** `@simplewebauthn/server` (backend) and `@simplewebauthn/browser`
   (frontend).
2. **A passkey login skips TOTP.** We require `userVerification: 'required'`, so
   the authenticator already performed a second factor (PIN/biometric). The
   `locked` and `emailVerified` checks still apply. A passkey also counts as the
   second factor wherever one is required — the administrator guard and the
   default requirement ([auth security](auth-security.md), D).
3. **Challenges live in the database, not Redis.** `REDIS_HOST` is optional and
   queues/realtime are driver-based, so login must not depend on Redis. Challenges
   are single-use with a 5-minute TTL; a croner job purges expired rows. A signed
   JWT (like the TOTP partial-auth token) is not enough: it cannot be consumed, so
   it could be replayed.
4. **Re-authentication mirrors TOTP.** Adding or removing a passkey requires
   `password` (+ `otp` when TOTP is enabled), exactly like `totp.validation.ts`
   `disable`.
5. **Discoverable credentials** (`residentKey: 'required'`), so login needs no
   email and the browser can offer passkeys in the login form's autofill
   (conditional UI).
6. **The RP ID is frozen.** It is derived from `APP_URL`'s hostname, with an
   optional `WEBAUTHN_RP_ID` override. Every passkey is bound to it — renaming the
   domain invalidates all of them, the same way the encryption identifiers must
   never follow a rename.

## Phase 1 — Schema

```prisma
model UserPasskey {
  id           String    @id @default(ulid()) @db.Char(26)
  userId       String    @map("user_id") @db.Char(26)
  credentialId String    @unique @map("credential_id") @db.VarChar(512) // base64url
  publicKey    Bytes     @map("public_key")
  counter      Int       @default(0) // many synced passkeys always report 0
  transports   Json?
  deviceType   String    @map("device_type") @db.VarChar(32) // singleDevice | multiDevice
  backedUp     Boolean   @map("backed_up")
  name         String    @db.VarChar(255)
  lastUsedAt   DateTime? @map("last_used_at")
  createdAt    DateTime  @default(now()) @map("created_at")
}

model PasskeyChallenge {
  id        String               @id @default(ulid()) @db.Char(26)
  challenge String               @db.VarChar(255)
  type      PasskeyChallengeType // REGISTRATION | AUTHENTICATION
  userId    String?              @map("user_id") @db.Char(26) // registration only
  expiresAt DateTime             @map("expires_at")
}
```

Additive only — two new tables, no backfill. `credentialId` is `VARCHAR(512)` so
the unique index stays under InnoDB's 3072-byte key limit in utf8mb4 while leaving
room for long credential IDs.

## Phase 2 — Backend `passkey` module

Same layout as `totp/`: `passkey.module.ts`, `.routes.ts`, `.controller.ts`,
`.service.ts`, `.validation.ts`, `.resource.ts`; registered in `modules.ts`.

**Config** (`auth.schema.ts`): `WEBAUTHN_RP_ID` (optional, defaults to the
`APP_URL` host), `WEBAUTHN_RP_NAME` (defaults to `appName`) and
`WEBAUTHN_ORIGINS` (comma-separated, defaults to the `APP_URL` origin). Set
`WEBAUTHN_ORIGINS` whenever the frontend is served from another origin than
`APP_URL` — e.g. the Quasar dev server — or every ceremony fails the origin
check.

**`PasskeyService`**

- `generateRegistrationOptions(user)` — excludes existing credentials, stores a
  challenge
- `verifyRegistration(user, response, name)` — consumes the challenge (delete
  before verify, so it cannot race), saves the credential
- `generateAuthenticationOptions()` — no user, stores a challenge
- `verifyAuthentication(response)` — consumes the challenge, looks up by
  `credentialId`, verifies, updates `counter` and `lastUsedAt`, returns the user
- `list` / `rename` / `delete`, scoped to the owning user
- `purgeExpiredChallenges()` — scheduler job

**Routes**

| Route                                 | Guards                    | Purpose                                  |
| ------------------------------------- | ------------------------- | ---------------------------------------- |
| `POST /auth/passkey/options`          | `passkeyChallengeLimiter` | Login challenge                          |
| `POST /auth/passkey/verify`           | `authLimiter`             | Verify → `sendAuthResponse` (`remember`) |
| `POST /passkeys/registration/options` | `auth()`, `authLimiter`   | Body: `password` (+ `otp`)               |
| `POST /passkeys/registration/verify`  | `auth()`, `authLimiter`   | Body: `response`, `name`                 |
| `GET /passkeys`                       | `auth()`                  | List                                     |
| `PATCH /passkeys/:passkeyId`          | `auth()`                  | Rename                                   |
| `DELETE /passkeys/:passkeyId`         | `auth()`, `authLimiter`   | Body: `password` (+ `otp`)               |

**`AuthController.loginWithPasskey`** reuses `sendAuthResponse` and the
`EMAIL_NOT_VERIFIED` partial-auth branch from `login` (extract it into a helper).
A `locked` user gets the same error as a password login. All verification
failures return one generic 401, so responses don't reveal which credentials
exist.

**Shared types** go in `common/entities`, like `TotpSetupData`.

## Phase 3 — Frontend

- `services/PasskeyService.ts` and `stores/passkey-store.ts`, following the TOTP
  ones
- `LoginPage.vue`: a "Sign in with passkey" `<m-btn>`, plus
  `autocomplete="username webauthn"` on the email field and conditional mediation
  (`startAuthentication({ useBrowserAutofill: true })`) on mount; hidden when
  `browserSupportsWebAuthn()` is false
- `auth-store.ts`: the passkey login result goes through the same post-login
  handling as `verifyOTP`
- `SecuritySettingsPage.vue`: a Passkeys section listing name, created and last
  used, with rename and delete; an "Add passkey" button that goes through the
  recent-auth step, runs the browser prompt, then asks for a name (pre-filled
  from the browser/OS hint). Each passkey shows "synced" or "only on this
  device" (`backedUp`), so users know whether losing that device matters
- **Several devices.** A passkey syncs within its ecosystem (iCloud Keychain,
  Google Password Manager, password managers); otherwise the browser offers
  signing in with a phone through a QR code. When a login response reports
  `authenticatorAttachment: 'cross-platform'`, offer "Save a passkey on this
  device too?"
- **Automatic upgrade.** After a password sign-in, call `startRegistration` with
  `useAutoRegister: true` (WebAuthn conditional create): supporting browsers
  create a passkey without a prompt, so users get one without finding the
  setting. Silent when unsupported or refused. The options endpoint needs a
  variant gated by "just signed in" instead of the recent-auth step
- A cancelled browser prompt (`NotAllowedError`) is silent — no error toast
- **Deferred:** keep the browser's passkey list current with the WebAuthn
  Signal API. Login failures are one generic 401, so `signalUnknownCredential`
  could hide a valid passkey after an expired challenge; it needs a distinct
  "unknown credential" answer first. Where supported: `signalUnknownCredential` when a login names a deleted credential,
  `signalAllAcceptedCredentials` after a delete, `signalCurrentUserDetails`
  after a name or email change
- Translation keys in all 5 locales

## Phase 4 — Tests

- **Unit** (`PasskeyService`): mock `@simplewebauthn/server`'s `verify*`. Cover
  expired, consumed and wrong-type challenges, an unknown credential, and a
  credential owned by another user (rename/delete).
- **Integration**: a full register → login round-trip against the real DB. A
  small software authenticator in `tests/integration/app/utils/passkey.ts`
  generates real attestation/assertion responses, so verification isn't mocked.
  Also cover TOTP being skipped, `locked` users, unverified email →
  `PARTIAL_AUTH`, and re-auth on add/delete.
- **E2E** (`passkey.spec.ts`): Chromium's CDP virtual authenticator
  (`WebAuthn.addVirtualAuthenticator`). `test.skip` when not Chromium — this
  covers desktop Chrome and Pixel 7; Firefox, WebKit and iPhone skip. Flow: add a
  passkey in settings → log out → sign in with it → dashboard.

## Remaining order

1. ~~Schema + service + unit tests~~, ~~routes/controller + integration tests~~
2. ~~Open fixes 1–6 above~~
3. ~~Recent-auth step (fix 7), shared with the auth security plan~~
4. ~~Frontend: settings, then login~~
5. ~~Notification email on passkey added/removed, through the mail queue~~
6. ~~E2E, i18n polish, user docs page~~

All done. Recovery codes cover passkeys too ([auth security](auth-security.md),
D).

The login button can stay hidden until a user has a passkey, so each phase can
ship on its own.

## Open questions

- ~~Native client~~ — the only other client is the Electron planning tool. It
  will sign in through the system browser (OAuth, [auth security](auth-security.md),
  G), where passkeys already work, so no `assetlinks.json` or
  `apple-app-site-association` is needed.
- **Admin view** of passkey counts or revocation in user management — defer.
