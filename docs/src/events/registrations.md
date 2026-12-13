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
- **The event's data hasn't been wiped.** After _Delete sensitive data_ or
  _Delete all registrations_, the event stays closed for good (see
  [Data & deletion](./data-and-deletion#after-deleting)). Deleting single
  registrations changes nothing.

The event's card and its dashboard say which of these is missing.

_Show event on main page_ decides whether the event appears in the public list
of events. An event that isn't listed can still be reached by its link.

## Statuses

| Status         | Meaning                                               |
| -------------- | ----------------------------------------------------- |
| **Pending**    | Waiting for the team to accept it                     |
| **Waitlisted** | Arrived when there was no place left; waiting for one |
| **Accepted**   | Has a place                                           |

:::tabs
== Automatic acceptance

```mermaid
stateDiagram-v2
  direction TB

  state "Pending" as PENDING
  state "Waitlisted" as WAITLISTED
  state "Accepted" as ACCEPTED
  state VALIDATION <<choice>>
  state PROOF_CHECK <<choice>>
  state CAPACITY_CHECK <<choice>>

  [*] --> VALIDATION: Submitted

  VALIDATION --> [*]: Form changed
  VALIDATION --> PROOF_CHECK: Form unchanged

  PROOF_CHECK --> CAPACITY_CHECK: Proof texts match
  PROOF_CHECK --> PENDING: Proof texts differ, flagged

  PENDING --> ACCEPTED: Team accepts
  PENDING --> WAITLISTED: Team waitlists

  CAPACITY_CHECK --> ACCEPTED: Place free
  CAPACITY_CHECK --> WAITLISTED: Group full

  WAITLISTED --> ACCEPTED: Team accepts

  PENDING --> [*]: Deleted
  WAITLISTED --> [*]: Deleted
  ACCEPTED --> [*]: Deleted
```

== Acceptance by hand

```mermaid
stateDiagram-v2
  direction TB

  state "Pending" as PENDING
  state "Waitlisted" as WAITLISTED
  state "Accepted" as ACCEPTED
  state VALIDATION <<choice>>

  [*] --> VALIDATION: Submitted

  VALIDATION --> [*]: Form changed
  VALIDATION --> PENDING: Form unchanged, flagged if proof texts differ

  PENDING --> ACCEPTED: Team accepts
  PENDING --> WAITLISTED: Team waitlists

  WAITLISTED --> ACCEPTED: Team accepts

  PENDING --> [*]: Deleted
  WAITLISTED --> [*]: Deleted
  ACCEPTED --> [*]: Deleted
```

:::

- **A submission is refused** if something the form shows changed while the
  registrant was filling it in:
  - someone on the team edited the form;
  - someone edited event details the form shows or calculates with, such as
    the price, the dates, the organizer or the location;
  - the registrant's group filled up, or a place in it became free again.

  No registration is created; they're asked to reload the page and fill in the
  form again. Change the form before opening registration where you can (see
  [Changing a form that has registrations](./form/changing)).

- **The price is checked as well.** If the amount the registrant's form
  calculated differs from the amount Inscriva calculates, the submission is
  refused the same way, so nobody registers for an amount they weren't shown.
- **Only the team accepts** a pending or waitlisted registration; nobody moves
  up automatically. A full group is a warning then, not a stop.
- **A flagged registration** is marked with a red icon in the status column,
  and the event's contact gets a _Check before accepting_ email. It stays
  pending until someone reviews it. Questions
  marked _Keep as proof_ save their exact wording with the registration
  ([Keeping proof](./form/privacy#keeping-proof)). A flag means the wording the
  registrant saw differs from the saved one, usually because of a technical
  problem, so you can't rely on the saved proof. Contact the registrant before
  deciding on it.

A new registration is:

- **Pending** if the event accepts registrations _by hand_ (_Accept
  registrations_ in the event's details), or if it's flagged;
- otherwise **Waitlisted** if the event (or its group) is full, and
  **Accepted** if not.

Decide on a pending registration with _Review_, in the registration's menu
(_Participants_) or at the top of its details. The review shows how many
places are left to accept in its group and offers the likely choice first:
_Accept_ while places are left, _Put on waiting list_ once the group is full.
For a flagged registration it also shows both wordings side by side, and
either decision needs you to confirm that you clarified them with the
registrant.
A waitlisted registration is accepted with _Accept_ in its menu.

## Places and the waiting list

- **Only participants take up places.** Registrations with any other
  [role](./form/questions#role) (staff) are never counted and never
  waitlisted.
- **Pending and waitlisted registrations count too.** Everyone holds their
  place in the queue, so the event is full when accepted, pending and
  waitlisted participants together reach the limit. This holds when you
  accept by hand as well: the registration page shows the event as full once
  that many applications are in, even before you decided on them.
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
