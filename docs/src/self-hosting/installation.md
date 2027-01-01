# Installation

This page sets up Inscriva with Docker Compose: the app, its database and a
volume for uploaded files. It assumes the [requirements](./#what-you-need) are
in place. All commands run on the server.

## 1. Create a directory and the Compose file

```bash
mkdir -p /opt/inscriva && cd /opt/inscriva
curl -fsSL -o compose.yaml \
  https://raw.githubusercontent.com/marvin-wtt/Inscriva/v2.0.0/compose.example.yaml
```

The file defines three services:

- **`db`**: PostgreSQL 18, storing its data in the `postgres` volume.
- **`migrate`**: runs once on every start, applies database migrations, then
  exits.
- **`app`**: Inscriva itself, on port 3000 of `127.0.0.1` only. It is reached
  through the [reverse proxy](./reverse-proxy), never directly. Uploads go to
  the `storage` volume.

## 2. Write the `.env` file

Compose reads `.env` from the same directory, both for the app's settings and
for the database password. Create it with the settings every instance needs:

```ini
# Pin a release line; `docker compose pull` then updates within it.
TAG=2.0

# The public address, exactly as users type it: https, no trailing slash.
APP_URL=https://events.example.org

# Database. DB_PASSWORD creates the PostgreSQL user; DATABASE_URL must repeat it.
DB_PASSWORD=change-me
DATABASE_URL=postgresql://inscriva:change-me@db:5432/inscriva

# Email (see the Email page for providers and Mailjet)
EMAIL_FROM=events@example.org
EMAIL_ADMIN=you@example.org
SMTP_HOST=smtp.example.org
SMTP_PORT=587
SMTP_USERNAME=events@example.org
SMTP_PASSWORD=change-me
```

- **`DB_PASSWORD`**: use a long random value without special characters, as it
  is part of a URL: `openssl rand -hex 24` prints one. Put the same value in
  `DATABASE_URL`.
- **`EMAIL_FROM`** is the sender of every email; **`EMAIL_ADMIN`** receives
  the feedback users send from the app.
- **`SMTP_PORT`**: `587` (STARTTLS) or `465` (TLS from the start). The
  encryption follows the port. See [Email](./email).

Everything else has a working default. [Configuration](./configuration) lists
every setting.

## 3. Generate the secrets

Inscriva needs two secrets, for protecting forms and two-factor recovery
codes, plus a key that encrypts uploaded files. The image generates
them:

```bash
docker run --rm ghcr.io/marvin-wtt/inscriva:2.0 \
  node scripts/generate-secrets.mjs >> .env
```

This appends `CSRF_SECRET`, `TOTP_RECOVERY_CODE_SECRET` and
`STORAGE_ENCRYPTION_KEYS` to `.env`.

::: danger Back up `.env` now
`STORAGE_ENCRYPTION_KEYS` is the only key to the uploaded files. Without it they
cannot be read, and no one can recover them. Store a copy of `.env` somewhere
other than this server, such as a password manager.
:::

Then restrict who can read the file:

```bash
chmod 600 .env
```

## 4. Start Inscriva

```bash
docker compose up -d
```

The first start downloads the images, creates the database and applies the
migrations, which takes a minute or two. Check that everything is up:

```bash
docker compose ps
curl -s http://127.0.0.1:3000/api/v1/health
```

`migrate` shows as exited (that is its job), `app` as `healthy`, and the health
check answers `{"status":"ok",…}`.

If `app` keeps restarting, look at its log: `docker compose logs app`. A
missing or invalid setting is named at the top, for example
`APP_URL: Invalid URL`.

## 5. Set up the reverse proxy

The app now answers on `127.0.0.1:3000`. Make it reachable at `APP_URL` with
HTTPS by following [Reverse proxy](./reverse-proxy), then come back here.

## 6. Create the first administrator

Until an administrator exists, the app logs a setup banner at every start:

```bash
docker compose logs app | grep -A2 "SETUP REQUIRED"
```

Among the (JSON) log lines are:

```
SETUP REQUIRED - this instance has no administrator yet.
Create one at: https://events.example.org/setup?token=…
Setup token:   …
```

If the link doesn't work, open `/setup` and paste the token.

Open the link and create your account. It becomes the system administrator,
who verifies organizations and manages the instance.

- The token lives only in the memory of the running app. It changes at every
  restart and stops working once setup is done.
- Run a single app instance during setup: with several, each logs its own token.

## 7. Before you go live

- **Send a test email**: use "Forgot password" on the login page with your
  administrator address. If nothing arrives, see [Email](./email#troubleshooting).
- **Add the [form editor license](./form-editor-license)**: production use of
  the form editor requires a SurveyJS Creator license.
- **Check that the server's disk is encrypted**: the app encrypts uploads, but
  registrations, health details included, are plain text in the database. Ask
  your hosting provider, or encrypt the disk yourself, for example with LUKS.
- **Set up [encrypted backups](./backups)** of the database, the uploads and
  `.env`.
- **Consider [bot protection](./optional-features#bot-protection)** if
  registrations or sign-up are public.
- **Fill in the legal pages** (imprint, privacy policy) in the administration
  area, if your jurisdiction requires them.

## Without Docker

Docker is the recommended way: the image is what's built and tested. Inscriva
also runs directly with Node.js, if you'd rather manage it yourself. You need
Node.js 24.11 or newer and a PostgreSQL database (15 or newer), then:

```bash
git clone https://github.com/marvin-wtt/Inscriva.git && cd Inscriva
git checkout v2.0.0                  # the release you want
npm ci
cp backend/.env.example backend/.env # then fill it in
npm run build-and-migrate
npm run production
```

The app listens on `APP_PORT` (default 8000) and serves the API, the web app
and these docs. Keep it running with a process manager such as systemd, put a
[reverse proxy](./reverse-proxy) in front of it, and make sure `UPLOAD_DIR`
and `TMP_DIR` are writable. To upgrade, check out the new release and run
`npm ci` and `npm run build-and-migrate` again before restarting.

To deploy on [Coolify](https://coolify.io) instead, see
[Deploying with Coolify](./coolify).
