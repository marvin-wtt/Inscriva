# Messages

_Event → Contact_ sends emails to the event's registrants, such as a packing
list to all participants or a change of plans to one group, and keeps every
message sent. It's for directors and coordinators; other roles don't see
it.

## Writing a message

The _Write_ tab has the usual fields: recipients, subject, text and
attachments. The text editor is the one described in
[Writing emails](./writing-emails), with variables, conditions and buttons, so
one message can greet everyone by name and show each group its own details.

### Choosing recipients

_To_ offers ready-made groups and individuals:

- **Groups of people**, such as all participants, all counselors or everyone on
  the waiting list, and on events with several groups, the same split by
  group. A group stays offered as long as it would add someone.
- **Individuals**, found by name. The search ignores accents: "muller" finds
  "Müller".

Picking a group drops the individuals it already covers, so nobody gets the
message twice.

::: warning Pending registrations can't be messaged
Registrations waiting to be accepted aren't offered as recipients. Accept them
first, or wait until you've decided.
:::

### Reply-to and priority

- **Reply to**: where answers go. Inscriva suggests the event's contact email.
- **Priority**: _High_, _Normal_ or _Low_. It only marks the email in the
  recipient's mail program; it doesn't make it arrive sooner.

### Check before sending

_Send_ first opens **Check before sending**: how many recipients and emails it
will send, who has no email address and won't get it, and a **preview as
received by** each recipient, with their own values filled in. It warns about
a broken placeholder, such as a condition that was never closed.

## Drafts

An unsent message is kept as a draft **in your browser**, so a reload or a
closed tab doesn't lose it. It's not shared with your team or other devices.
When a draft is restored, its **attachments have to be added again**.

## Sent messages

The _Sent_ tab lists every message, searchable. Open one to see its
recipients, reply-to address and attachments.

- **Start from a sent message** copies its subject, text and attachments into
  a new one; you choose the recipients again.
- **Not delivered**: messages that bounced for some recipients are marked.
  Correct the email address in the registration, then use _Send again_ for
  just those recipients.
- **Deleting** a message removes it from the history only; emails already
  delivered aren't affected.

Each registration's [history](./participants#history) also lists the messages
it was sent.

## Good to know

- **Every address of a registration gets the message**: all answers tagged
  [_Email_](./form/data-tags), such as the participant's and a parent's.
- **Messaging one person** is quicker from _Participants_: the registration's
  menu → _Send message_.
- **Bounces are detected only if the instance is set up for it**; otherwise an
  undeliverable address goes unnoticed. Ask your administrator if bounces never
  show up.
