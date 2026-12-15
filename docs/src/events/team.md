# Team & roles

The people running an event are its **team**, managed under _Event → Settings
→ Access_. Each member has one [role](../concepts/roles-and-permissions), which
decides what they see and do in this event, and in no other.

## Inviting someone

_Add_ asks for an email address, a role and when the access ends. Someone
without an account gets their access as soon as they sign up with exactly that
address; until then they're listed under _Pending invitations_.

**Access expires** when you choose: when the event ends, a day, a week, a month
or three months after it, on a date of your own, or never. Expired
members stay listed, marked _Expired_, so you can extend their access.

Change someone's role with _Edit_, remove them with _Remove_, or leave the
event yourself with _Leave event_.

## What each role can do

_Role permissions_ on the Access page shows this table in the app.

| Area                                  | Director | Coordinator | Treasurer |  Counselor  | Viewer |
| ------------------------------------- | :------: | :---------: | :-------: | :---------: | :----: |
| Event settings, form, privacy         |   edit   |    edit     |     –     |      –      |   –    |
| Deleting the event                    |    ✓     |      –      |     –     |      –      |   –    |
| Team                                  |  manage  |     see     |     –     |     see     |  see   |
| Audit log                             |    ✓     |      –      |     –     |      –      |   –    |
| Registrations                         |   all    |     all     |     –     |  see, add   |  see   |
| Messages                              |    ✓     |      ✓      |     –     |      –      |   –    |
| Automated emails                      |   edit   |    edit     |     –     |      –      |   –    |
| Table templates                       |   edit   |    edit     |     –     |     use     |  use   |
| Files                                 |   edit   |    edit     |     –     |     see     |  see   |
| Rooms                                 |   edit   |    edit     |     –     | assign beds |  see   |
| Program                               |   edit   |    edit     |     –     |    edit     |  see   |
| Tasks                                 |   edit   |    edit     |     –     |    edit     |  see   |
| Chores and duty roster                |   edit   |    edit     |     –     |    edit     |  see   |
| Info board                            |   edit   |    edit     |     –     |    edit     |  see   |
| Registration fees                     |   all    | see, record |    all    |      –      |  see   |
| Expenses                              |   all    |     own     |    all    |     own     |   –    |
| Income                                |    ✓     |      –      |     ✓     |      –      |   –    |
| Payouts                               |   all    |     own     |    all    |     own     |   –    |
| Finance settings, categories, locking |    ✓     |      –      |     ✓     |      –      |   –    |

_Own_: their own expenses and payouts only, such as signing their own payout
slip. While the [finances are locked](./finances#locking-the-finances), nobody
changes expenses, income or categories. _All_ in registrations means seeing,
adding, editing and deleting.

## Who else has access

- **The organization's admins** can see the event, edit its settings and see
  the team, without appearing in it. They don't see registrations. The Access
  page says so.
- **System administrators** only through temporary access they request with a
  reason, which appears in the [audit log](./audit-log).

## Good to know

- **Every role except treasurer sees health details.** Directors,
  coordinators, counselors and viewers all see registrations in full, sensitive
  answers included. Give the viewer role with that in mind.
- **Treasurers never see registrations.** They see fees by name, contact email,
  group and payment reference, but no answers.
- **A role applies to this event only.** Copying the event doesn't copy its
  team.
