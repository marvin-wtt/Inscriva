# Groups

An international event, such as a youth exchange, often runs one group per
country, each with its own organizer, its own places and sometimes its own
price and terms. In Inscriva, **every country of an event is a group**. An
event with a single country has a single group, and you'll hardly notice it.

The countries are chosen when the event is created and
[can't be changed afterwards](../concepts/languages#an-event-s-content).

## Per-group settings

These can be set once for every group, or separately for each:

| Setting                             | Where                                     |
| ----------------------------------- | ----------------------------------------- |
| Organizer                           | _Settings → Edit_                         |
| Contact email                       | _Settings → Edit_                         |
| Maximum number of participants      | _Settings → Edit_                         |
| Price                               | _Settings → Edit_                         |
| Files, such as terms and conditions | _Settings → Files_, with a group per file |

**Automated emails are always per group**: each group has its own set, in its
language (_Settings → Automated emails_). See [Automated emails](./automated-emails).

Everything a registrant sees resolves to their group: the organizer and contact
in the form ([group variables](./form/variables#group-variables)), the price,
the files linked from the form, the emails they receive. With a participant
limit per group, each group fills up and gets a waiting list on its own.

## Choosing the group

Registrants choose their group **before** the form, on the event's page; each
option shows its free places or that it's full. The form then belongs to that
group.

- **Share one link per group** to skip the choice: the event's link with
  `?group=` and the country code, such as `…/events/<id>?group=fr` for the
  French group. The registration's group can't be chosen anywhere else.
- **Changing the group restarts the form.** Registrants can switch with
  _Change group_ at the top of the page, after confirming; every answer is
  cleared, because it was given to the old group's form, texts and terms.

## Group is not where someone lives

The group says which part of the event someone belongs to, not their address
or nationality. A participant of the French group may live in Germany. How a
country question relates to the group is set per question; see
[Country](./form/questions#country).

## Changing a registration's group

Rarely needed, but possible: _Participants_ → the registration's menu → _Change
group_. The dialog shows each group's free places.

- The answers stay as they were given and aren't checked against the new
  group, including terms the person accepted for the old one.
- Status and waiting list don't change, and no email is sent.
- The change is recorded in the audit log.

## Good to know

- **The duty roster can spread duties across groups**: _Balance groups_ on a
  chore suggests people from different groups, as long as it stays fair.
- **Registration fees in Finances can be totalled per group**, since a partner
  organization often collects its own group's fees.
- **Statistics, the room planner and participant tables** can filter or show by
  group.
