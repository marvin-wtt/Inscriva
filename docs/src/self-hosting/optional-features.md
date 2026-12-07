# Optional features

Everything on this page is off until you configure it. Add the settings to
`.env` and apply them with `docker compose up -d`.

## Automatic translation

Organizers can fill in event texts and forms in several languages. With a
translation provider, a button next to each multilingual field translates the
text into the other languages. Without one, the button is hidden.

::: code-group

```ini [DeepL]
TRANSLATION_DRIVER=deepl
DEEPL_API_KEY=…
# Free keys (ending in :fx) and Pro keys are told apart automatically.
```

```ini [Azure]
TRANSLATION_DRIVER=azure
AZURE_TRANSLATOR_KEY=…
AZURE_TRANSLATOR_REGION=westeurope
```

```ini [Google]
TRANSLATION_DRIVER=google
GOOGLE_TRANSLATE_API_KEY=…
```

:::

Texts are sent to the provider when someone uses the button, and only then.
Mention the provider in your privacy policy.

## Bot protection

Sign-up, "forgot password", event registrations and the contact form are open
to anyone, and so to bots. With
[Cloudflare Turnstile](https://www.cloudflare.com/products/turnstile/), visitors
pass a mostly invisible check before submitting them:

```ini
CAPTCHA_DRIVER=turnstile
TURNSTILE_SITE_KEY=…
TURNSTILE_SECRET=…
```

Create the widget in the Cloudflare dashboard for the hostname of `APP_URL`.
`TURNSTILE_HOSTNAMES` (comma-separated) overrides which hostnames are accepted;
never list `localhost` in production.

## Error tracking

Errors are always written to the [log](./monitoring#logs). To also collect them
in [Sentry](https://sentry.io) (or a compatible service such as GlitchTip):

```ini
ERROR_TRACKING_DRIVERS=sentry
SENTRY_DSN=https://…@….ingest.sentry.io/…
```

## Product name

`APP_NAME` (default `Inscriva`) replaces the name in the web app, the emails,
link previews and authenticator apps:

```ini
APP_NAME=Summer Camps Example
```

No rebuild is needed; the change applies on the next start.
