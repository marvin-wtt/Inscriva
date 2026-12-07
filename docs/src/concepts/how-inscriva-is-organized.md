# How Inscriva is organized

Inscriva is built around a few things that belong to each other. Knowing how
they fit together explains most of what you see in the app: who can open what,
why an event is or isn't visible, and where a setting lives.

```
Instance  (one installation, e.g. events.example.org)
 └─ Organization  (the legal entity: a club, an association, a school)
     ├─ Events        (camps, seminars, workshops …)
     │   └─ Registrations
     └─ Newsletters
         └─ Subscribers
```

## Instance

An instance is one installation of Inscriva, run by an operator on a server
of their own (see [Self-hosting](../self-hosting/)). Its **system
administrators** verify organizations and look after the instance. They don't
see your events' data by default: see
[Roles & permissions](./roles-and-permissions#system-administrators).

## Accounts

People who **organize** have an account. People who **register** don't need
one: participants fill in an event's registration form without signing up, and
everything they want to change goes through the organizer.

One account can work in many organizations, events and newsletters, with a
different role in each.

## Organizations

An organization is the legal entity behind events and newsletters: the one
that answers for them and for the personal data people enter. Every event and
every newsletter belongs to exactly one organization.

Organizations are reviewed by the instance's administrators before their events
can go public. See [Organizations & verification](./organizations).

## Events

An event is anything people register for: a camp, a seminar, a workshop, a
youth exchange. It has its own registration form, its own team, and modules
such as the room planner, the program and finances that you can switch on or
off per event.

The people running an event are its **team**. Team membership is separate from
the organization: you can run an event without being a member of the
organization that owns it, and being a member of the organization doesn't put
you on the team of its events.

## Newsletters

A newsletter is a mailing list owned by an organization. People subscribe and
confirm by email (double opt-in), and its team writes and sends the messages.
Like events, newsletters have a team of their own.

## Where to find things

The profile menu (your initials, bottom left on large screens and top right on
phones) leads to the three areas you work in:

- **Events**: the events you're on the team of.
- **Newsletters**: the newsletters you're on the team of.
- **Organizations**: the organizations you're a member of.

System administrators also find **Administration** there.
