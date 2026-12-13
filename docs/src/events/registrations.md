# Registrations

A registration is one submitted form: one person's answers, their
[group](./groups), their status and what they owe. This page explains when
people can register and what happens to a registration afterwards. The
registrations themselves are under _Event → Participants_.

## When people can register

Registration is open only when all of this holds:

- **The registration window is open.** Set the opening and closing date under
  _Settings → Edit_, or click the registration status on the event's dashboard
  to change it or open and close registration right away. **Without a window,
  registration stays closed.** A closing
  date is required once you set an opening date; with only a closing date,
  registration opens right away.
- **The organization is verified.** See
  [Organizations & verification](../concepts/organizations#what-waits-for-verification).
- **The form is consistent with the privacy information.** See
  [Privacy in the form](./form/privacy#when-nobody-can-register).
- **Registration data hasn't been deleted.** Once it has, the event stays
  closed for good.

The event's card and its dashboard say which of these is missing.

_Show event on main page_ decides whether the event appears in the public list
of events. An event that isn't listed can still be reached by its link.

## Statuses

| Status         | Meaning                                               |
| -------------- | ----------------------------------------------------- |
| **Pending**    | Waiting for the team to accept it                     |
| **Waitlisted** | Arrived when there was no place left; waiting for one |
| **Accepted**   | Has a place                                           |

A new registration is:

- **Waitlisted** if the event (or its group) is full;
- otherwise **Accepted** right away if the event accepts registrations
  _automatically_, or **Pending** if it accepts them _by hand_ (_Accept
  registrations_ in the event's details).

Pending and waitlisted registrations are accepted with _Accept_ in the
registration's actions (_Participants_ → the registration's menu).

## Places and the waiting list

- **Only participants take up places.** Registrations with any other
  [role](./form/questions#role) (staff) are never counted and never
  waitlisted.
- **Pending and waitlisted registrations count too.** Everyone holds their
  place in the queue, so the event is full when accepted, pending and
  waitlisted participants together reach the limit.
- **With a limit per group**, each group fills up on its own.
- **Nobody moves up automatically.** When a place frees up, for example after
  a cancellation or after you raise the limit, the dashboard lists it under
  _Needs attention_ (_Free places for the waiting list_). Accept the next
  person yourself.

## Emails along the way

Each change of status can send an automated email
(_Settings → Automated emails_),
if the event has one for it:

| What happens                             | Email                      |
| ---------------------------------------- | -------------------------- |
| A registration is submitted              | Registration submitted     |
| It's accepted                            | Registration confirmed     |
| It goes onto the waiting list            | Registration waitlisted    |
| It's accepted from the waiting list      | Accepted from the waitlist |
| Its answers are changed after submitting | Registration updated       |
| It's deleted                             | Registration canceled      |
| A payment is recorded                    | Payment received           |

When you accept or delete a registration, you can choose not to send the
email. The event's contact address also gets an email for each new
registration.

## Cancelling

To cancel a registration, **delete** it (_Participants_ → its menu →
_Delete_). There's no "cancelled" status: a deleted registration is gone for
good. You can give a reason, which is kept in the audit log, and the
_Registration canceled_ email tells the person.

If the person already paid, decide first whether the money goes back: refund
it, or keep it, for example as a cancellation fee. See [Money](./money).

## Good to know

- **The team can register people outside the window**: a team member who may
  add registrations can open the form even when registration is closed. The
  form doesn't enforce required fields or the age range for them.
- **Editing answers** sends the _Registration updated_ email, if there is one,
  listing what changed. Sensitive answers are never included.
- **Changing a registration's group** (_Change group_) moves it without
  checking its answers against the new group, without changing its status and
  without an email.
- **Statuses don't move by themselves**: nothing accepts, waitlists or expires
  a registration on its own except at the moment it's submitted.
