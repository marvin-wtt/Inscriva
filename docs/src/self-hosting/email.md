# Email

Inscriva sends account emails (verification, password reset, sign-in codes),
registration confirmations and the messages organizers write to participants.
It sends through an SMTP server or through Mailjet's API.

## SMTP

Most email providers and hosting companies offer SMTP. Use an account meant
for sending from applications. A personal mailbox works for a test, but is
often limited to a few hundred messages a day, which a bulk message to
participants can exceed.

```ini
EMAIL_FROM=events@example.org
SMTP_HOST=smtp.example.org
SMTP_PORT=587
SMTP_USERNAME=events@example.org
SMTP_PASSWORD=…
```

| Port  | `SMTP_SECURE` | Encryption                                            |
| ----- | ------------- | ----------------------------------------------------- |
| `587` | `false`       | STARTTLS: the connection starts plain and is upgraded |
| `465` | `true`        | TLS from the first byte                               |

`SMTP_SECURE` follows the port, so set it only for a server that pairs them
differently. `true` on port 587 fails to connect, as does `false` on 465.

Optional addresses:

- **`EMAIL_REPLY_TO`**: where replies go, if not to `EMAIL_FROM`.
- **`EMAIL_ENVELOPE_FROM`**: the envelope sender (return path) that bounce
  reports are sent to. Defaults to `EMAIL_FROM`. See [Bounces](#bounces).

## Mailjet

Instead of SMTP, Inscriva can send through the
[Mailjet](https://www.mailjet.com) API:

```ini
EMAIL_DRIVER=mailjet
EMAIL_FROM=events@example.org
MAILJET_API_KEY=…
MAILJET_API_SECRET=…
```

`EMAIL_FROM` must be a sender address or domain validated in Mailjet.

## Deliverability

Emails from a new server easily end up in spam. For the domain of `EMAIL_FROM`,
set up the DNS records your provider documents:

- **SPF**: allows your provider's servers to send for the domain.
- **DKIM**: signs each message; the provider gives you the key to publish.
- **DMARC**: tells receivers what to do with messages that fail both. Start
  with `v=DMARC1; p=none; rua=mailto:you@example.org` and tighten it once
  reports look clean.

Tools such as [mail-tester.com](https://www.mail-tester.com) score a test
message and point out what is missing.

## Bounces

A bounce is a message that could not be delivered, for example to a mistyped
address. Inscriva detects bounces and shows them in the event's message
history, so organizers can correct the address. Without bounce handling,
undelivered messages go unnoticed.

### With SMTP

Rejections the SMTP server reports while sending are detected without setup.
Many bounces arrive later, as a report emailed to the envelope sender. To pick
those up, give Inscriva a **dedicated mailbox** for them:

```ini
EMAIL_ENVELOPE_FROM=bounces@example.org
EMAIL_BOUNCE_IMAP_HOST=imap.example.org
EMAIL_BOUNCE_IMAP_PORT=993
EMAIL_BOUNCE_IMAP_SECURE=true
EMAIL_BOUNCE_IMAP_USERNAME=bounces@example.org
EMAIL_BOUNCE_IMAP_PASSWORD=…
```

The app checks the mailbox every few minutes, reads unread messages, marks
them read and moves them to the trash. Use the mailbox for nothing else.

### With Mailjet

Mailjet reports bounces through a webhook. Choose a random secret, then
register the webhook URL for the "bounce" event in the Mailjet dashboard:

```ini
MAILJET_WEBHOOK_SECRET=a-long-random-value
```

```
https://events.example.org/api/v1/webhooks/mailjet/a-long-random-value
```

## Troubleshooting

- **Nothing arrives**: run `docker compose logs app | grep -i mail`. Sending
  happens in the background and is retried, so errors appear in the log rather
  than in the browser.
- **Connection errors or timeouts**: check `SMTP_PORT` and `SMTP_SECURE`
  against the table above. Some hosting providers block outgoing port 25 and
  sometimes 465 and 587; ask yours, or use Mailjet.
- **Authentication errors**: some providers (such as Google or Microsoft 365)
  require an app password or a dedicated SMTP service instead of your normal
  password.
- **Mail arrives in spam**: see [Deliverability](#deliverability).

To test without sending real email, set `EMAIL_DRIVER=noop`: nothing is sent at
all.
