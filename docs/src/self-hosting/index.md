# Self-hosting

Inscriva runs on your own server as a single Docker image,
`ghcr.io/marvin-wtt/inscriva`, which serves the API, the web app and this
documentation. This guide takes you from an empty server to a running,
production-ready instance.

## What you need

- **A Linux server** with [Docker Engine](https://docs.docker.com/engine/install/)
  and the Docker Compose plugin (`docker compose version` works).
- **A domain name** pointing at the server, e.g. `events.example.org`.
- **A reverse proxy** that terminates TLS (HTTPS) and forwards to the app.
  [Caddy](./reverse-proxy#caddy) is the shortest path; any proxy works.
- **An email account for sending**: an SMTP server, or a
  [Mailjet](https://www.mailjet.com) account. Inscriva emails confirmations,
  password resets and messages to participants, so this is not optional.
- **A database**: MySQL ≥ 8.0.1 or MariaDB ≥ 10.6. The example Compose file
  includes MariaDB, so you only need your own if you already run one.
- **A SurveyJS Creator license** for the form editor in production. It is
  licensed per developer, not per instance; see
  [Form editor license](./form-editor-license).

Redis and S3-compatible storage are optional. You need them only to
[run several instances](./several-instances).

## How it fits together

```
Browser ──HTTPS──▶ Reverse proxy ──HTTP──▶ app (port 3000) ──▶ MariaDB
                                             │
                                             └──▶ /data volume (uploads)
                                             └──▶ SMTP server / Mailjet
```

The `migrate` service runs once before the app on every start, applying
database migrations. Background work (sending email, scheduled clean-ups) runs
inside the app container; there is no separate worker to run.

## Image tags

| Tag      | Contents                                                  |
| -------- | --------------------------------------------------------- |
| `X.Y.Z`  | One exact release                                         |
| `X.Y`    | The newest patch release of `X.Y` (recommended for `TAG`) |
| `latest` | The newest release                                        |
| `edge`   | The current development branch. Not for production        |

## The guide

1. [Installation](./installation): Docker Compose, the `.env` file, the first
   administrator.
   Using Coolify? See [Deploying with Coolify](./coolify) instead.
2. [Reverse proxy](./reverse-proxy): HTTPS with Caddy or nginx.
3. [Email](./email): SMTP or Mailjet, deliverability and bounces.
4. [Storage](./storage): where uploads live, encryption at rest, S3.
5. [Form editor license](./form-editor-license): the SurveyJS key the form
   editor needs in production.
6. [Optional features](./optional-features): automatic translation, bot
   protection, error tracking.
7. [Backups](./backups) and [Upgrading](./upgrading): the two things to set up
   before you rely on the instance.

For reference: [Configuration](./configuration) lists every setting;
[Monitoring](./monitoring) covers logs, the health check and metrics;
[Several instances](./several-instances) covers scaling out.

Once it runs, [Administration](./administration) explains the area where system
administrators verify organizations, help users and watch background jobs.
