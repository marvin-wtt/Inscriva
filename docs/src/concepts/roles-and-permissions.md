# Roles & permissions

What you can do in Inscriva depends on your **role**, and roles are given per
thing: per organization, per event and per newsletter. Being a director of one
event says nothing about the next one, and being an organization's admin
doesn't put you on its events' teams.

## Organization roles

| Role       | Can                                                                                                                                                  |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Admin**  | Edit and delete the organization, manage its members and privacy notice, create events and newsletters for it, see all of its events and newsletters |
| **Member** | Create events for the organization and see its members                                                                                               |

### Admins see events, never registrations

An organization's admins automatically get limited access to **every** event
and newsletter of the organization, without being on their teams:

- on events: see the event, edit its settings, and see who is on its team;
- on newsletters: see the newsletter and who runs it.

They **never** see registrations or subscribers this way. The organization is
responsible for the data, but responsibility is not a reason to read it. To see
an event's registrations, an admin needs a role on that event's team like
anyone else.

## Event roles

Each person on an event's team has one role:

| Role            | For                                                                                                                         |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **Director**    | Leading the event: everything, including the team, finances, the audit log and deleting the event                           |
| **Coordinator** | Running the event day to day: registrations, messages, automated emails, form, rooms, program, tasks, duty roster and files |
| **Treasurer**   | Money only: fees and payments, expenses, income and payouts. No access to registrations                                     |
| **Counselor**   | Staff on site: sees registrations, works on the program, tasks and duty roster, assigns beds                                |
| **Viewer**      | Reading: registrations, rooms, program, tasks, duty roster and files, without changing anything                             |

Coordinators and counselors handle **their own** expenses and payouts only;
directors and treasurers handle everyone's. The full table, area by area, is
in [Team & roles](../events/team#what-each-role-can-do).

Access to an event can **expire**: when inviting someone you choose until when,
for example a week after the event ends. Choose "Never" only for people who
keep working on the event afterwards.

## Newsletter roles

| Role       | Can                                                              |
| ---------- | ---------------------------------------------------------------- |
| **Owner**  | Everything, including the team and deleting the newsletter       |
| **Editor** | Edit the newsletter, write and send messages, manage subscribers |
| **Viewer** | See the newsletter and its messages, but not the subscribers     |

## Inviting people

You invite people by email address. Someone without an account gets their
access as soon as they sign up with exactly that address; there's nothing else
to accept.

## System administrators

The administrators of an instance verify organizations and look after the
instance. That role does **not** give them access to your data:

- they work with your event, newsletter or organization only through **access
  they request** for that one item, with a reason, for a limited time;
- every such access is **recorded in the event's audit log**, so the event's
  directors see who looked, when and why;
- when such access starts, the event's directors, the newsletter's owners or
  the organization's admins get an **email** with the reason;
- the role works only with two-factor authentication turned on.

Outside such access, an administrator has whatever role they hold themselves,
like any other user.

## Good to know

- **Roles combine, but only what each one grants.** An organization admin who
  is also a counselor on an event has the counselor's access to its
  registrations plus the admin's access to its settings, and nothing beyond
  either.
- **The last admin of an organization can't leave or be removed**, so an
  organization is never left without one.
- **Leaving an event**: _Event → Settings → Access → Leave event._
