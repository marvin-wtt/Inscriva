# Deploying with Coolify

[Coolify](https://coolify.io) is a self-hosted platform that runs Docker
applications and databases and handles domains and HTTPS. Inscriva's repository
has a `compose.yaml` made for it: the app and its migrations, with the database
and Redis as separate Coolify resources. Coolify's proxy replaces the
[reverse proxy](./reverse-proxy) of the manual setup.

Menu names below follow Coolify 4; check
[Coolify's documentation](https://coolify.io/docs/applications/builds/docker-compose)
if yours differ.

## 1. Create the database

In your project, create a **PostgreSQL** resource (15 or newer), then start
it. Copy its **Internal URL** from the database's _General_ settings: the app
uses it as `DATABASE_URL`.

Add a **Redis** resource as well only if you plan to
[run several instances](./several-instances).

## 2. Create the app

Add a new resource from the Git repository `https://github.com/marvin-wtt/Inscriva`
(public repository), and set:

- **Build pack / strategy**: _Docker Compose_;
- **Docker Compose Location**: `/compose.yaml`;
- under _Advanced_, **Connect to Predefined Network**, so the app reaches the
  database through its internal URL.

The file uses the published image, so nothing is built on your server.

## 3. Set the environment variables

Coolify lists every variable of `compose.yaml` under _Environment Variables_.
The required ones are marked and must be set before deploying:

| Variable                                   | Value                                                   |
| ------------------------------------------ | ------------------------------------------------------- |
| `APP_URL`                                  | The public address, e.g. `https://events.example.org`   |
| `DATABASE_URL`                             | The database's internal URL from step 1                 |
| `CSRF_SECRET`, `TOTP_RECOVERY_CODE_SECRET` | Long random values, e.g. from `openssl rand -base64 32` |
| `EMAIL_FROM`, `EMAIL_ADMIN`                | See [Email](./email)                                    |

Also set the `SMTP_*` settings (or Mailjet's), `STORAGE_ENCRYPTION_KEYS` (see
[Storage](./storage#encryption-at-rest); **keep a copy outside Coolify**) and
`SURVEYJS_LICENSE_KEY` ([form editor license](./form-editor-license)).

Optional: set `TAG` to a release line such as `2.0`. Without it you get
`latest`, which includes major versions; see [Upgrading](./upgrading).
Everything else is optional, too; see [Configuration](./configuration).

## 4. Add the domain and deploy

Under _Domains_, give the **app** service its domain with the app's port:
`https://events.example.org:3000`. The port tells Coolify's proxy where to
forward; visitors still use the normal HTTPS port. Leave the `migrate`
service without a domain.

Deploy. The `migrate` service applies the database migrations and exits, then
`app` starts.

## 5. Create the first administrator

Open the app service's logs and look for _SETUP REQUIRED_: the line below it
holds the setup link. See
[Create the first administrator](./installation#_6-create-the-first-administrator).

## Upgrading and backups

- **Upgrade** by changing `TAG` (or keep `latest`) and redeploying; the
  migrations run first. Read the release notes before, as in
  [Upgrading](./upgrading).
- **Back up the database** with the database resource's scheduled _Backups_
  in Coolify, and the uploads in the `storage` volume (or your S3 bucket) as in
  [Backups](./backups). Keep a copy of your environment variables, above all
  `STORAGE_ENCRYPTION_KEYS`.
- **Encrypt the server's disk and wherever the backups are stored**: the
  database and its dumps hold registrations in plain text.
