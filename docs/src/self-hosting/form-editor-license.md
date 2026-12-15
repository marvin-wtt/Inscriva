# Form editor license

Organizers build registration forms with
[SurveyJS Creator](https://surveyjs.io/survey-creator), a commercial component
that Inscriva embeds. Inscriva itself is open source, but **running the form
editor in production requires a SurveyJS Creator license.** Without one the
editor still works, but shows a banner saying that it is unlicensed.

Registration forms themselves (what participants fill in) are built with the
free, MIT-licensed SurveyJS Form Library and need no license.

## How SurveyJS licenses work

SurveyJS licenses Creator **per developer**, not per instance, domain or
user. A developer who holds a license may use the editor in the applications
they build. Read the
[SurveyJS licensing terms](https://surveyjs.io/licensing) for the details that
apply to you, for example whether you count as a developer when you only host
Inscriva.

## Getting a key

- **You already hold a SurveyJS developer license**: generate a key in your
  SurveyJS account.
- **You don't**: buy one from [SurveyJS](https://surveyjs.io/pricing), or
  [ask the Inscriva maintainers](https://github.com/marvin-wtt/Inscriva/discussions)
  whether they can provide a key for your instance. Depending on how you use
  Inscriva, this may be possible.

## Adding the key

The key is sent to the browsers of everyone who opens the form editor, so
restrict it to your domain when you generate it (see
[Remove the alert banner](https://surveyjs.io/remove-alert-banner)). Then add
it to `.env`:

```ini
SURVEYJS_LICENSE_KEY=…
```

and apply it with `docker compose up -d`. No rebuild is needed: the web app
reads the key from the server. Open any event's form editor to check that the
banner is gone.
