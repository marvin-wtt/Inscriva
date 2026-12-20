# How Inscriva is organized

Inscriva is built around a few things that belong to each other. Knowing how
they fit together explains most of what you see in the app: who can open what,
why an event is or isn't visible, and where a setting lives.

```mermaid
flowchart TB
  admins(["System administrators"])
  account(["Your account"])

  subgraph instance["Instance: one installation, e.g. events.example.org"]
    subgraph org["Organization: a club, an association, a school"]
      events["Events<br/>camps, seminars, workshops …"]
      newsletters["Newsletters"]
      registrations["Registrations"]
      subscribers["Subscribers"]
      events --> registrations
      newsletters --> subscribers
    end
  end

  admins -. verify .-> org
  account -- member --> org
  account -- team --> events
  account -- team --> newsletters

  participant(["Participants, no account"]) -- register --> registrations
  reader(["Readers, no account"]) -- subscribe --> subscribers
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

Your work happens in three **areas**:

- **Events**: the events you're on the team of.
- **Newsletters**: the newsletters you're on the team of (shown once you have
  one).
- **Organizations**: the organizations you're a member of (shown once you have
  one).

System administrators also have **Administration**.

### The workspace switcher

The **workspace switcher** takes you between them, and between the events,
newsletters and organizations inside them. On large screens it's at the top
left, showing where you are; on phones it's in the top bar and opens as a
sheet from the bottom.

- Each area lists your items, up to a handful; _All events_ (and so on) opens
  the full list, where you also create new ones.
- Archived events are marked _Archived_, and organizations that aren't
  verified yet show their status (_Not submitted_, _Awaiting review_,
  _Rejected_).
- _Event overview_ leads back to the public list of events.
- System administrators with [temporary access](./roles-and-permissions#system-administrators)
  to an item see it in a section of its own, with the time it ends and a way
  to end it early.

### The profile menu

The profile menu (your initials, bottom left on large screens and top right on
phones) has the same three areas, plus your account settings, the language,
light or dark mode and signing out. On phones it also has _Help_, which sits
next to it on large screens.
