# Automated emails

Inscriva emails registrants by itself when something happens to their
registration: when they register, are accepted, go onto the waiting list and
so on. You decide what each email says, or whether it's sent at all:
_Event → Settings → Automated emails_.

## The emails

| Email                          | Sent when                                                           |
| ------------------------------ | ------------------------------------------------------------------- |
| **Registration submitted**     | Someone submits a registration                                      |
| **Registration confirmed**     | A registration is accepted                                          |
| **Registration waitlisted**    | A registration goes onto the waiting list because the group is full |
| **Accepted from the waitlist** | A waitlisted registration is accepted                               |
| **Registration updated**       | A registration's answers are changed after submitting               |
| **Registration canceled**      | A registration is deleted                                           |
| **Payment requested**          | Payment is [requested](./money#asking-for-payment)                  |
| **Payment reminder**           | A requested payment is overdue                                      |
| **Payment received**           | A payment is recorded for the registration                          |

Each goes to every email address of the registration (all questions tagged
[_Email_](./form/data-tags)), with replies going to the group's contact email.

A new event gets all nine from its preset, or copies them from the event it
was copied from.

## One email per group

**Every [group](./groups) has its own set of emails**, written in its language:
an event for Germany and France has a German and a French _Registration
confirmed_. On events with several groups, choose the group at the top of the
page and edit its emails together.

There's no email "for all groups": if a group has no email for a step, its
registrants get none.

## Editing, pausing, deleting

Open an email to change its **subject**, **text** and **attachments**. The
text editor is the same as for messages; see
[Writing emails](./writing-emails) for variables, conditions and buttons.

- **Pause** stops an email without losing it, for example while you rework
  it. The page shows _Paused — no email is sent_. Resume it the same way.
- **Delete** removes it; the step then sends nothing (_No email is sent_), and
  you can add a new one with _Add template_.

## Broken references

When the form changes, an email can refer to a question or choice that no
longer exists, or to an answer now marked as sensitive, which emails leave
out. It's still sent, with a gap or the wrong part of a condition. A
warning marks such emails in the list, and opening one shows what is wrong.
The dashboard's _Needs attention_ card counts the affected emails until they
are fixed.

An email with a broken placeholder or an unclosed condition can't be saved, as
it could never be sent.

## Which variables you get

Every email can use the registrant's name, contact details, address, form
answers, group, price and payment reference, and the event's details. Some
emails have extras:

- _Registration updated_: **Changes**, the fields the edit changed with their
  new values.
- _Payment received_: **Amount received**, **Paid on** and **Still open**.
- _Payment requested_ and _Payment reminder_: **Amount requested**, **Still
  open**, **Due on**, **How to pay**, the account's **IBAN** and **holder**,
  and on a reminder its **number**.
- _Registration confirmed_ and _Accepted from the waitlist_: **How to pay**.

## Good to know

- **The team can skip an email.** Accepting, editing or deleting a
  registration asks whether to send the matching email, so a correction doesn't
  have to notify anyone.
- **The event's contact address is notified** of every new registration, in a
  separate email it doesn't control. Its subject says whether the team has to
  act: _New registration_ when it was accepted, _New registration on the
  waiting list_, _Action required_ when it's pending until someone decides on
  it, or _Check before accepting_ when it's
  [flagged](./registrations#statuses). Replying to it answers the registrant.
- **Sensitive answers never appear in emails**, even when a variable would
  print them. _Changes_ says that a sensitive field changed, without its value.
- **Copied events start with every email active**, even the ones that were
  paused in the original.
- **Emails are sent in the background** and retried if the mail server is
  unreachable. Undelivered emails show up in the registration's
  [history](./participants#history).
