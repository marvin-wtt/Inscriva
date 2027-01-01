# Administration

System administrators look after an instance: they verify organizations, help
users, and keep an eye on background jobs. The first administrator is created
during [installation](./installation#_6-create-the-first-administrator); the
area is under _Profile menu → Administration_.

::: warning Two-factor authentication required
Administrator rights only work with
[two-factor authentication](../account#security) turned on. Without it, an
administrator is an ordinary user.
:::

## Dashboard

Counts of users, organizations, events, registrations and files, and a **Needs
attention** list: organizations awaiting review, failed background jobs, users
who never confirmed their email, paused features, and missing legal documents.

## Organizations

Every organization with its status. **Review** shows the submitted details,
the published privacy notice and the applicant's note, and records a decision:

| Decision                | Effect                                                                        |
| ----------------------- | ----------------------------------------------------------------------------- |
| **Approve**             | It can publish events and send newsletters. The note is shared with it        |
| **Reject**              | It can't; its events stay private. A reason is required and shown to it       |
| **Revoke verification** | For a verified organization: its public events are hidden immediately         |
| **Reinstate**           | For a rejected one: its events come back as they were, with no need to relist |

The organization's admins are emailed with every decision, and every
administrator is emailed when an organization enters review. An organization
can only be deleted once it owns nothing.

## Events and Newsletters

Lists of every event and newsletter on the instance. Administrators can
publish or unpublish an event, close its registration, delete it, or **move**
it (or a newsletter) to another organization, for example before deleting an
organization. Moving to an unverified organization hides the event until that
one is verified.

## Users

Every account with its status (_Active_, _Locked_, _Unverified_), role, last
sign-in and whether two-factor authentication is on.

- **Lock** stops someone from signing in; **Unlock** reverses it.
- **Reset 2FA** removes two-factor authentication and recovery codes, for
  someone who lost both. They can then sign in with their password alone.
- **Delete** removes the account for good.
- **Edit** changes a user's details and system role, which is how you make
  someone an administrator.
- **Create user** adds an account directly, without the person signing up.

## Jobs

Background work such as sending email runs in queues. _Jobs_ shows each queue
with its pending, active and failed jobs. Failed jobs can be **retried** or
**deleted**, per queue. A growing number of failed mail jobs usually means an
[email setting](./email#troubleshooting) is wrong.

## Paused features

_Paused features_ stops a self-service feature for the whole instance, for
example during a spam wave or when storage runs short. Visitors see a notice
that the instance paused it, so nobody takes it for an organizer's decision;
nothing already stored is touched. **Resume** turns it back
on.

| Feature                      | Paused, nobody can…                        | Still works                                  |
| ---------------------------- | ------------------------------------------ | -------------------------------------------- |
| **New accounts**             | create an account                          | signing in, password resets, **Create user** |
| **Event registrations**      | register for an event                      | managers adding registrations by hand        |
| **New organizations**        | create an organization                     | existing organizations and their review      |
| **Newsletter sign-ups**      | subscribe through a public newsletter page | confirmation and unsubscribe links           |
| **New events**               | create an event                            | existing events and their registrations      |
| **File uploads**             | upload files or attach them to messages    | existing files; messages without attachments |
| **Messages and newsletters** | send event messages or newsletters         | automatic emails, mail already queued        |
| **Receipt scanning**         | have receipts read automatically           | entering expenses by hand                    |
| **Automatic translation**    | translate texts automatically              | translating by hand                          |

Pausing **New events** or **File uploads** keeps the instance from growing
when storage or load runs short; receipt scanning and automatic translation
are paid services you can stop on a budget. While uploads are paused, an event
page whose registration form asks for a file says so before opening it;
visitors can go on and skip file questions that aren't required.

Pausing asks for an optional **note**, for example when it comes back; visitors
see it below the notice, and **Edit note** changes it while paused. Each pause
shows who paused it and when. It takes effect within about ten
seconds on every server of the instance.

To take the whole instance offline instead, set `MAINTENANCE_MODE=true` in the
server environment; every API request is then answered with _503 Service
Unavailable_, and scheduled jobs such as clean-ups don't run.

## Administrator access

Administration doesn't open events, newsletters or organizations by itself.
To work in one you don't manage, for example to help with a support request,
**request administrator access** on its page, with a reason. You then have
every permission there **for 60 minutes**, or until you end it.

- Each access is recorded with its reason. For events it appears in the
  event's [audit log](../events/audit-log), so its directors see it.
- _Administrator access_ in this area lists every grant, by every
  administrator, for review among peers. Grants can't be edited or deleted.
- Your own roles keep working as usual; the access only fills the gap above
  them.

## Legal content

_Legal Content_ holds the instance's **Imprint** and **Privacy Policy**, linked
in the footer of public pages. The platform's privacy policy covers accounts
and the platform itself; registrations are covered by each organization's own
[privacy notice](../organizations/privacy-notice). Many jurisdictions require
both pages; the dashboard flags missing ones.
