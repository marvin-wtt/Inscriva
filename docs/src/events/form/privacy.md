# Privacy in the form

The form decides what personal data an event collects, so it is also where
Inscriva checks that the [privacy information](../../concepts/privacy) covers
it. Three settings on a question's _Registration_ tab do this: _Privacy
category_, _Privacy consent_ and the consent's purpose.

## Privacy categories

_Privacy category_ says what kind of personal data a question collects, using
the same categories as the privacy information: contact details, date of
birth, health and so on. Data tags suggest one (an _Email_ question is
_contact_ data), but set it on every question that collects personal data.

Some categories are **special categories**, sensitive data with stricter rules:
**health (including medication), allergies, disability support and
religion**. Answers to questions in a special category:

- need a legal basis, usually the registrant's **consent**;
- are **never included in emails**, not even in an email template that lists
  all answers;
- are kept for a **shorter period** and can be deleted separately (_Settings →
  Data & deletion_).

::: warning Only tagged questions are sensitive
Inscriva doesn't detect sensitive answers by itself. A free-text field such as
"Anything else we should know?" can collect health details without being
treated as sensitive. Tag it, or word it so it doesn't invite them.

What your team notes itself belongs in an
[internal field](../internal-fields#sensitive-information), ticked as sensitive
if it is.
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

A consent question is a yes/no question with _Privacy consent_ ticked. It's
consent under data protection law, such as to photos, the newsletter or health
data; accepting rules or terms is no such consent, so use _Keep as proof_ alone
for those. A consent is a kind of proof, so the setting appears once _Keep as
proof_ is ticked, and only on yes/no questions. Its wording and answer are
stored with each registration, exactly as the registrant saw them, as proof of
what they agreed to (see [Keeping proof](#keeping-proof)). Unticking _Keep as
proof_ removes the consent too.
Set:

- **Consent purpose**: what it's asked for. It offers the purposes that can be
  asked for as consent: medical care, catering, internal documentation,
  photo publication, transport and the newsletter.
- **Covers sensitive answers**: the special categories it covers. Answers to
  questions in those categories require it. Leave it empty for a consent
  about something else, such as photos or the newsletter.

The easiest way is **Add consent question**, offered in the box of every
sensitive question without one. It adds a consent at the end of the form,
written in all five languages, that:

- appears only once a question it covers has been answered;
- must then be ticked: it's never preselected;
- leaves people free to decline: not consenting means leaving the sensitive
  questions empty, and the text says so.

The generated wording names the event team as recipient and care during the
event as purpose. **Edit it if yours differ.**

One consent can cover several categories, such as health and allergies for
care during the event.

### Newsletter consent

A consent with the purpose _Newsletter_ lets the organization import everyone
who agreed into one of its newsletters later. Each of them then still confirms
by email.

## Keeping proof

Tick **Keep as proof** on any question whose exact wording and answer you want
to keep with each registration, such as a permission to swim or a confirmation
of the terms. Consent questions are always kept.

For every kept question the registrant could see, the registration stores:

- the texts around it: page, panel and entry titles;
- its title, description and the options offered, with placeholders such as
  the child's name filled in. **Don't fill in answers to sensitive questions**
  (such as `{medication}`): the text is stored as shown, so the answer would be
  kept with it;
- the answer as shown, including comments and _Other_ texts. A question left
  empty is stored as _Not answered_;
- a copy of each file its texts link to, such as the terms in
  `[terms]({_file.toc})`, as it was when the person registered. Replacing or
  deleting the file later doesn't change the kept copy. Private files aren't
  kept, since registrants can't open them.

While registration is open, uploading, replacing or deleting a file the form
links to asks anyone filling in the form to start over, just like saving a
change to the form.

**Sensitive questions keep their wording only, never the answer.** The editor
shows a red note under the setting when that applies, also when only some
columns or panel questions are sensitive. Deleting sensitive data later removes
answers from the proof too.

Open a registration and choose _Questions kept as proof_ to read them and open
the kept files. They're part of the data export and are deleted with the
registration.

If the form changes while someone is filling it in, submitting is refused and
they're asked to reload and fill it in again. If the wording they saw still
differs from the stored one, the registration waits for your review (see
[Statuses](../registrations#statuses)). Options can't be shown in random order,
since then everyone would see a different list.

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
  answers it covered. The stored proof stays as a record of what was agreed at
  the time.
- **Removing, renaming or untagging a sensitive question** once registrations
  exist asks for confirmation: its stored answers would no longer count as
  sensitive. Hide the question instead. See
  [Changing a form that has registrations](./changing).
