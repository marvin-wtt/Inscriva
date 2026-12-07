# Privacy in the form

The form decides what personal data an event collects, so it is also where
Inscriva checks that the [privacy information](../../concepts/privacy) covers
it. Three settings on a question's _Registration_ tab do this: _Privacy
category_, _Consent_ and the consent's purpose.

## Privacy categories

_Privacy category_ says what kind of personal data a question collects, using
the same categories as the privacy information: contact details, date of
birth, health and so on. Data tags suggest one (an _Email_ question is
_contact_ data), but set it on every question that collects personal data.

Some categories are **special categories**, sensitive data with stricter rules:
**health, allergies, medication, disability support and religion**. Answers to
questions in a special category:

- need a legal basis, usually the registrant's **consent**;
- are **never included in emails**, not even in an email template that lists
  all answers;
- are kept for a **shorter period** and can be deleted separately (_Settings →
  Data & deletion_).

::: warning Only tagged questions are sensitive
Inscriva doesn't detect sensitive answers by itself. A free-text field such as
"Anything else we should know?" can collect health details without being
treated as sensitive. Tag it, or word it so it doesn't invite them.
:::

## When nobody can register

The privacy rules are enforced at registration, not while you edit, so the
editor never refuses to save. But **an event refuses every registration** while
its form:

- asks for a category the privacy information doesn't list, or
- asks for a special category that relies on consent, without a consent
  question covering it.

The affected question shows a message in the editor with the fix (_Open privacy
settings_ or _Add consent question_), the event's dashboard shows a notice, and
the public event page says registration isn't possible at the moment. This
applies to registrations by the team too.

## Consent questions

A consent question is a yes/no question with _Consent_ ticked; only yes/no
questions have that setting. Its
wording is stored with each registration, exactly as the registrant saw it, as
proof of what they agreed to. Set:

- **Consent purpose**: what it's asked for, from the privacy information's
  purposes, such as medical care, photo publication or the newsletter.
- **Unlocks sensitive data**: the special categories it covers. Answers to
  questions in those categories require it.

The easiest way is **Add consent question**, offered in the box of every
sensitive question without one. It adds a consent at the end of the form,
written in all five languages, that:

- appears only once a question it covers has been answered;
- must then be ticked: it's never preselected;
- leaves people free to decline: not consenting means leaving the sensitive
  questions empty, and the text says so.

The generated wording names the event team as recipient and care during the
event as purpose. **Edit it if yours differ.**

One consent can cover closely related categories with one purpose, such as
health, allergies and medication for care during the event. Keep unrelated
purposes (photos, the newsletter) in separate questions, and never merge a
consent with the terms and conditions.

### Newsletter consent

A consent with the purpose _Newsletter_ lets the organization import everyone
who agreed into one of its newsletters later. Each of them then still confirms
by email.

## Good to know

- **A required sensitive question** gets a note in the editor: registering then
  depends on consent, which needs a good reason. If a law requires the data,
  give it another legal basis in the privacy settings instead; the note goes
  away.
- **The form stops before submitting** if a sensitive answer lacks its consent,
  for example because the consent question is hidden, and asks the registrant
  to agree or remove the answer.
- **Team edits aren't checked for consent.** A team member may record what a
  parent said on the phone, with consent given outside the form. That's the
  organizer's responsibility, and the audit log records the edit.
- **Withdrawing consent** is done by editing the registration and emptying the
  answers it covered. The stored consent text stays as proof of what was
  agreed at the time.
- **Removing, renaming or untagging a sensitive question** once registrations
  exist asks for confirmation: its stored answers would no longer count as
  sensitive. Hide the question instead. See
  [Changing a form that has registrations](./changing).
