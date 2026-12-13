# Common questions

Short answers to what people ask most, with links to the details.

## For organizers

### Why can't anyone register?

Registration needs all of these:

- a **registration window** that's open now (_Settings → Edit_); without one,
  registration stays closed;
- a **verified organization**;
- a form whose sensitive questions are covered by the **privacy information**
  and a **consent question**;
- event data that **hasn't been wiped** with _Delete sensitive data_ or
  _Delete all registrations_.

The event's card and dashboard say which is missing. See
[When people can register](./events/registrations#when-people-can-register).

### Why isn't my event in the public list?

Either _Show event on main page_ is off (_Settings → Edit_), or the
organization isn't verified. An unlisted event is still reachable by its link
once the organization is verified.

### Why didn't a registrant get an email?

- No question in the form is tagged [_Email_](./events/form/data-tags).
- There's no [automated email](./events/automated-emails) for that step and
  group, or it's paused.
- Someone chose not to send it when accepting or editing the registration.
- The address bounced: the registration's
  [history](./events/participants#history) shows _Not delivered_. Correct it and
  send again.
- It landed in spam. That's for the instance's operator to look into.

### Why is someone on the waiting list although places seem free?

Pending and waitlisted participants count towards the places too, and nobody
moves up automatically. Accept the next person yourself. See
[Places and the waiting list](./events/registrations#places-and-the-waiting-list).

### Why are names or emails missing in the participant list?

The form's questions aren't tagged. Open the form editor's
[Form check](./events/form/data-tags#form-check).

### Why can't I change a question in the form?

The form has registrations, and the editor opened with restricted access. See
[Changing a form that has registrations](./events/form/changing).

### Why can't I see the registrations of my organization's event?

Organization admins don't see registrations. Ask the event's director to add
you to its team. See [Roles & permissions](./concepts/roles-and-permissions).

### How do I cancel a registration?

Delete it (_Participants_ → its menu → _Delete_). See
[Cancelling](./events/registrations#cancelling).

### How do I reuse last year's event?

Create the new event with _Copy from another event_. See
[Copying an earlier event](./events/lifecycle#copying-an-earlier-event).

## For participants

### How do I change or cancel my registration?

Contact the organizer; their address is on the event page and in the emails
you received. See [Registering for an event](./participants/).

### I didn't get a confirmation email.

Check your spam folder. Whether and when emails are sent is up to the
organizer, so ask them if nothing arrives.

### Who can see my data?

The event's team, according to their role. See
[Your data](./participants/your-data).

## For accounts

### I lost my phone with the authenticator app.

Sign in with a [recovery code](./account#security). Without one, ask a system
administrator of your instance to reset two-factor authentication.

### Why can't I delete my account?

You're the only director, owner or admin of something. See
[Your account](./account#account).
