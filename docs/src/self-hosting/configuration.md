# Configuration

Every setting is an environment variable of the app container. With the example
Compose file they come from `.env`; apply changes with `docker compose up -d`.

The app checks all settings at startup and exits, naming each one that is
missing or invalid. An empty value counts as unset, so `FOO=` means "use the
default". The web app has no settings of its own: what it needs is read from
the backend at runtime, so the published image works for every deployment.

**Bold** settings are required.

## Application

| Variable               | Default                            | Description                                                                                                   |
| ---------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **`APP_URL`**          |                                    | Public address, e.g. `https://events.example.org`. Used in links in emails and to check request origins.      |
| `APP_NAME`             | `Inscriva`                         | Product name in the web app, emails, link previews and authenticator apps.                                    |
| `APP_PORT`             | `8000`                             | Port the app listens on. The example Compose file sets `3000`.                                                |
| `TRUST_PROXY`          | `loopback, linklocal, uniquelocal` | Proxies whose `X-Forwarded-For` is trusted. See [Reverse proxy](./reverse-proxy#trusted-proxies-trust-proxy). |
| `LOG_LEVEL`            | `info`                             | `error`, `warn`, `info`, `debug` or `trace`.                                                                  |
| `MAINTENANCE_MODE`     | `false`                            | `true` answers every API request with 503. See [Administration](./administration).                            |
| `SURVEYJS_LICENSE_KEY` |                                    | [Form editor license](./form-editor-license), required in production.                                         |

## Database

| Variable           | Default | Description                                                                  |
| ------------------ | ------- | ---------------------------------------------------------------------------- |
| **`DATABASE_URL`** |         | `mysql://user:password@host:3306/database`, MySQL ≥ 8.0.1 or MariaDB ≥ 10.6. |

`DB_PASSWORD` is read only by the example Compose file, to create the MariaDB
user.

## Secrets

Generate them with `node scripts/generate-secrets.mjs` in the image (see
[Installation](./installation#_3-generate-the-secrets)). Changing one signs
every user out.

| Variable                        | Description                                                                                                                                                                                                                                                                               |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`CSRF_SECRET`**               | Protects forms against cross-site requests.                                                                                                                                                                                                                                               |
| **`TOTP_RECOVERY_CODE_SECRET`** | Protects two-factor recovery codes and encrypts authenticator app secrets. Keep it: after a change, every authenticator app and recovery code stops working until an administrator resets two-factor authentication for the account. It also signs payment links, which stop working too. |

## Sessions and tokens

A session ends when it goes unused for its idle timeout, or once its lifetime
is over, however active. "Remember me" selects the longer pair.

| Variable                          | Default | Description                                               |
| --------------------------------- | ------- | --------------------------------------------------------- |
| `SESSION_IDLE_TIMEOUT`            | `30`    | Minutes without activity until a session ends.            |
| `SESSION_LIFETIME`                | `12`    | Hours until a session ends.                               |
| `SESSION_REMEMBER_IDLE_TIMEOUT`   | `14`    | Days without activity until a "remember me" session ends. |
| `SESSION_REMEMBER_LIFETIME`       | `30`    | Days until a "remember me" session ends.                  |
| `TOKEN_EXPIRATION_RESET_PASSWORD` | `10`    | Minutes a password reset link stays valid.                |
| `TOKEN_EXPIRATION_VERIFY_EMAIL`   | `10`    | Minutes an email verification link stays valid.           |

## Passkeys

Passkeys work without configuration: they are bound to the host of `APP_URL`.

| Variable           | Default             | Description                                                                                                                                                                     |
| ------------------ | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WEBAUTHN_RP_ID`   | host of `APP_URL`   | The domain passkeys are bound to, such as `example.org` to use them on its subdomains too. Changing it later makes every registered passkey stop working.                       |
| `WEBAUTHN_RP_NAME` | `APP_NAME`          | The name shown in the browser's passkey prompts.                                                                                                                                |
| `WEBAUTHN_ORIGINS` | origin of `APP_URL` | Comma-separated origins the app is served from, when that is not only `APP_URL`. Each must be on `WEBAUTHN_RP_ID` or a subdomain of it, and use https (http only on localhost). |

## Email

See [Email](./email).

| Variable                     | Default      | Description                                                                                                                              |
| ---------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `EMAIL_DRIVER`               | `smtp`       | `smtp`, `mailjet` or `noop` (send nothing).                                                                                              |
| **`EMAIL_FROM`**             |              | Sender of every email.                                                                                                                   |
| **`EMAIL_ADMIN`**            |              | Receives the feedback users send from the app.                                                                                           |
| `EMAIL_REPLY_TO`             |              | Where replies go, if not to `EMAIL_FROM`.                                                                                                |
| `EMAIL_ENVELOPE_FROM`        | `EMAIL_FROM` | Envelope sender (return path) for bounce reports.                                                                                        |
| `EMAIL_RATE_LIMIT`           |              | Most emails sent per window, for a provider that limits sending. Unset: no limit. Sign-in and account emails go first, newsletters last. |
| `EMAIL_RATE_LIMIT_WINDOW`    | `60`         | Minutes `EMAIL_RATE_LIMIT` counts over.                                                                                                  |
| `SMTP_HOST`                  | `localhost`  | SMTP server.                                                                                                                             |
| `SMTP_PORT`                  | `587`        | SMTP port.                                                                                                                               |
| `SMTP_SECURE`                | by port      | TLS from the start. `true` on port 465, otherwise `false` (STARTTLS).                                                                    |
| `SMTP_USERNAME`              |              | SMTP user.                                                                                                                               |
| `SMTP_PASSWORD`              |              | SMTP password.                                                                                                                           |
| `EMAIL_BOUNCE_IMAP_HOST`     |              | IMAP server of the bounce mailbox. Unset disables reading bounce reports.                                                                |
| `EMAIL_BOUNCE_IMAP_PORT`     | `993`        | IMAP port.                                                                                                                               |
| `EMAIL_BOUNCE_IMAP_SECURE`   | `true`       | TLS for IMAP.                                                                                                                            |
| `EMAIL_BOUNCE_IMAP_USERNAME` |              | IMAP user.                                                                                                                               |
| `EMAIL_BOUNCE_IMAP_PASSWORD` |              | IMAP password.                                                                                                                           |
| `MAILJET_API_KEY`            |              | Required with `EMAIL_DRIVER=mailjet`.                                                                                                    |
| `MAILJET_API_SECRET`         |              | Required with `EMAIL_DRIVER=mailjet`.                                                                                                    |
| `MAILJET_WEBHOOK_SECRET`     |              | Secret path segment of the bounce webhook. Unset disables it.                                                                            |

## Storage

See [Storage](./storage).

| Variable                  | Default           | Description                                                                      |
| ------------------------- | ----------------- | -------------------------------------------------------------------------------- |
| `STORAGE_LOCATION`        | `disk`            | Where new files go: `disk` or `s3`.                                              |
| `UPLOAD_DIR`              | `storage/uploads` | Upload directory. The example Compose file sets `/data/uploads/`.                |
| `TMP_DIR`                 | `storage/tmp`     | Directory for files being processed. The example Compose file sets `/data/tmp/`. |
| `STATIC_DIR`              | `storage/static`  | Directory of static files served by the app.                                     |
| `MAX_FILE_SIZE`           | `100000000`       | Largest upload, in bytes.                                                        |
| `STORAGE_ENCRYPTION_KEYS` |                   | `keyId:base64Key[,…]`; the first encrypts new files. Unset disables encryption.  |
| `S3_ENDPOINT`             |                   | Endpoint URL. Required with `s3`.                                                |
| `S3_REGION`               |                   | Region. Required with `s3`.                                                      |
| `S3_BUCKET`               |                   | Bucket. Required with `s3`.                                                      |
| `S3_ACCESS_KEY_ID`        |                   | Access key. Required with `s3`.                                                  |
| `S3_SECRET_ACCESS_KEY`    |                   | Secret key. Required with `s3`.                                                  |
| `S3_FORCE_PATH_STYLE`     | `true`            | Address the bucket as `endpoint/bucket`.                                         |
| `S3_OBJECT_PREFIX`        |                   | Prefix for every object key.                                                     |

## Background jobs, Redis and live updates

See [Several instances](./several-instances).

| Variable          | Default                                          | Description                                                              |
| ----------------- | ------------------------------------------------ | ------------------------------------------------------------------------ |
| `QUEUE_DRIVER`    | `database`                                       | `database`, `redis` or `memory` (single instance, jobs lost on restart). |
| `REALTIME_DRIVER` | `redis` with `QUEUE_DRIVER=redis`, else `memory` | How live updates reach other instances: `redis` or `memory`.             |
| `REDIS_HOST`      |                                                  | Redis server. When set, rate limits are counted in Redis too.            |
| `REDIS_PORT`      | `6379`                                           | Redis port.                                                              |
| `REDIS_USERNAME`  | `default`                                        | Redis user.                                                              |
| `REDIS_PASSWORD`  |                                                  | Redis password.                                                          |
| `REDIS_DB`        | `0`                                              | Redis database number (0–15).                                            |

## Optional features

See [Optional features](./optional-features).

| Variable                               | Default                                         | Description                                               |
| -------------------------------------- | ----------------------------------------------- | --------------------------------------------------------- |
| `TRANSLATION_DRIVER`                   |                                                 | `deepl`, `azure` or `google`. Unset hides auto-translate. |
| `DEEPL_API_KEY`                        |                                                 | DeepL key.                                                |
| `DEEPL_API_URL`                        | by key type                                     | DeepL API host, if not the standard free or Pro one.      |
| `AZURE_TRANSLATOR_KEY`                 |                                                 | Azure Translator key.                                     |
| `AZURE_TRANSLATOR_REGION`              |                                                 | Azure region, e.g. `westeurope`.                          |
| `AZURE_TRANSLATOR_ENDPOINT`            | `https://api.cognitive.microsofttranslator.com` | Azure endpoint.                                           |
| `GOOGLE_TRANSLATE_API_KEY`             |                                                 | Google Cloud Translation key.                             |
| `RECEIPT_SCAN_DRIVER`                  |                                                 | `azure`. Unset hides receipt scanning.                    |
| `AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT` |                                                 | Azure Document Intelligence endpoint.                     |
| `AZURE_DOCUMENT_INTELLIGENCE_KEY`      |                                                 | Azure Document Intelligence key.                          |
| `CAPTCHA_DRIVER`                       |                                                 | `turnstile`. Unset disables bot protection.               |
| `TURNSTILE_SITE_KEY`                   |                                                 | Turnstile site key.                                       |
| `TURNSTILE_SECRET`                     |                                                 | Turnstile secret.                                         |
| `TURNSTILE_HOSTNAMES`                  | hostname of `APP_URL`                           | Accepted hostnames, comma-separated.                      |
| `ERROR_TRACKING_DRIVERS`               |                                                 | `sentry`. Unset disables error reporting.                 |
| `SENTRY_DSN`                           |                                                 | Sentry DSN.                                               |

## Metrics

See [Monitoring](./monitoring#metrics).

| Variable          | Default     | Description                                                |
| ----------------- | ----------- | ---------------------------------------------------------- |
| `METRICS_ENABLED` | `false`     | Serve Prometheus metrics on their own port.                |
| `METRICS_PORT`    | `9464`      | Metrics port, never the app's.                             |
| `METRICS_HOST`    | `127.0.0.1` | Interface to listen on; `0.0.0.0` for a scraper in Docker. |
| `METRICS_TOKEN`   |             | Bearer token (16+ characters) the scraper must send.       |
