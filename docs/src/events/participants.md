# Participants

_Event → Participants_ lists every registration of the event. What the list
shows, which columns, which rows, in which order, is decided by the **table
template** you pick at the top. Several templates are usually prepared, such as
an overview, a contact list or a list for the kitchen, and you can
[create your own](./table-templates).

## Finding registrations

- **Template**: pick the view at the top. Templates meant for the event's
  current [phase](./lifecycle#the-phases) come first; the others follow under
  _For other phases_.
- **Search** across the columns the template shows.
- **Group**: on events with several groups, show one group only.
- **All form answers** shows every answer of the form as it was submitted,
  unformatted. It's meant for checking data, not for everyday use, so it's off
  by default: in _Edit templates_, turn on _Show all form answers_ in the ⋮
  menu to make it the last template for the whole team.

The dashboard's _Needs attention_ items, such as _Pending confirmations_ or
_Age outside event range_, open this page with a matching view already
filtered.

## Working with a registration

Open a registration's menu (on a phone, it's also in the details a row opens):

| Action           | What it does                                                                                                   |
| ---------------- | -------------------------------------------------------------------------------------------------------------- |
| **Show details** | Name, contact details, address, group, role, room and age at a glance                                          |
| **Edit**         | Opens the registration's form with its answers to change them                                                  |
| **Accept**       | Accepts a pending or waitlisted registration                                                                   |
| **Send message** | Writes an email to this registration's addresses                                                               |
| **Change group** | Moves it to another group (events with several groups). See [Groups](./groups#changing-a-registration-s-group) |
| **Delete**       | Removes it for good, as a cancellation. See [Cancelling](./registrations#cancelling)                           |

### Details and the other tables

_Show details_ opens an overview of the registration. Below its name, a chip
for each template the registration appears in shows it through that
template, so you can look up one person's contacts, allergies or room without
switching tables. On a phone, tapping a row opens the details on the template
you're looking at.

There, columns that sit next to each other and read the same repeated
question, such as an emergency contact's name and phone number, are shown
entry by entry: each name next to its number.

_Accept_, _Edit_ and _Delete_ ask whether to send the matching
[automated email](./registrations#emails-along-the-way); they say so when
there is none to send.

### History

Each registration has a **history**: when it was registered and by whom it was
changed, which fields changed, group moves, and every email it was sent,
including automated ones. Open a sent email to read it, see if it couldn't be
delivered, and **send it again**, for example after correcting a mistyped
address.

Entries you aren't allowed to see are left out, and the history says so.

## Custom fields

Some templates have columns staff fill in directly in the table, such as
_Paid in cash_, _Arrived_ or a note. They're **custom fields**: they belong to
the registration, but not to the form, so registrants never see them. Click
the cell to edit it; it saves when you leave it. A custom field can also hold a
file, such as a signed consent form scanned on arrival.

## Printing and exporting

- **Print** picks one or more templates and the groups to include, and prints
  them one after the other. Each template's print orientation applies.
  Long text wraps, and a table too wide for the page is shrunk to fit. If the
  text gets too small to read, use a template with fewer columns.
- **Export CSV** saves what's on screen, with the current template, search and
  filters, as a spreadsheet file.

## Good to know

- **The CSV matches your spreadsheet program.** With the app in German,
  French, Polish or Czech it's separated by semicolons, as Excel expects there;
  in English by commas. Accented characters open correctly in Excel.
- **Cells a template hides under a condition stay empty** in the export, as on
  screen.
- **Deleted data stays visible as deleted.** After sensitive answers or all
  registrations were deleted, the affected columns say _Deleted_ on screen, in
  print and in the export, and can't be sorted or searched.
- **Changes from other team members appear by themselves**: new registrations
  and edits show up without reloading.
- **Templates are shared** by the whole team. Changing one changes it for
  everyone.
