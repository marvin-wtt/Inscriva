# Registration Sheet — Table Templates in the Details View

Plan for [#528](https://github.com/marvin-wtt/Inscriva/issues/528); replaces the approach asked for in
[#572](https://github.com/marvin-wtt/Inscriva/issues/572).

## Problem

Team members looking up one person (e.g. emergency contacts) on a phone switch tables, tap the row, read, close,
switch again. Inside the row card, array columns stack: all names first, then all phone numbers, so the reader pairs
them in their head.

## Why this design

- **No new configuration.** Table templates already say what a team wants to see together. Showing them per
  registration adds no second place to keep in sync with the form, unlike a custom details layout.
- **Grouping by intent, not by guess.** The manager already chose the columns and their order. Columns reading the
  same list (`data.emergency_contacts.*.…`) are shown entry by entry; nothing is selected, labelled or reordered by
  heuristics.
- **One dialog.** The row card (`RegistrationRowCardDialog`) and the details dialog (`RegistrationDetailsDialog`)
  merge into one sheet, ending today's split.

## Behaviour

- Chips under the sheet header: **Overview** (today's details content) first, then every table template that includes
  the registration, in the table picker's order; templates for other phases last. Hidden templates are left out.
- **All form answers** (formerly _Original (Plain)_) is hidden by default, in the table picker and the sheet alike. An event-wide option in the
  ⋮ menu of the table templates dialog shows it again; it is then an ordinary visible template, the last one, with no case of its
  own in the sheet.
- Templates that don't include the registration are hidden, not disabled.
- Opened from a table row on a phone: starts on the table's current template. Opened anywhere else (row menu,
  dashboard, undelivered messages, history, `?registrationId=` link): starts on Overview.
- Switching chips never changes the table behind the sheet.
- When the selected template stops including the registration while open (e.g. status change), the sheet falls back
  to Overview.
- Every chip keeps the same header and full action menu.
- The chip row scrolls sideways (`HorizontalScroller`): the active chip is scrolled into view on open and on every
  switch, an edge with more chips fades, and devices without touch get arrow buttons there.
- On desktop the dialog's top edge stays put (`ResponsiveDialog`'s `anchor-top`), so switching views never moves the
  header and chips; its height follows the view, up to the screen.
- A view is a grid of the overview's tiles, in template order: one short value is a tile, an email address two
  (never split mid-word), lists and long display types (text, address, language skills, editor, files) the full
  width. Decided by the column's display type, never by data. Name columns are left out: the header shows the name.
- The table it was opened from stays a chip even when hidden (a dashboard link, Plain while off), as the table's own
  picker keeps it.

## Steps

### 1. Share the template logic (no visible change)

Extract from `frontend/src/components/event/table/useResultTableModel.ts` into pure functions the model keeps using:

- `templateIncludes(template, registration)` — filter expression, `filterStatus`, `localFilter`, `filterRoles` (an
  **exclusion** list). Group filter and search stay table-only: they are how the table is viewed, not the template.
- `templateColumns(template, groups)` — single-group column hiding, index and action columns.
- `templateRenderers(columns)` — renderer per column, purged columns included.

The existing `useResultTableModel` tests pass unchanged; each function gets unit tests.

### 1b. Hide All form answers by default

- New event setting key `tables` in `common/src/settings` (`{ showPlainTemplate: boolean }`, default `false`), with
  its backend validation entry, read and written through `useEventSettings`. No schema change.
- `useResultTableModel` takes it as an input and builds the plain template with `hidden: !showPlainTemplate`. The
  existing `hidden` handling does the rest: out of the picker, still resolvable by id, so a `#-1` link or a selected
  plain table keeps working.
- `TableTemplateIndexDialog` gets a toggle "Show all form answers" in a ⋮ menu by its title, for managers who may edit templates; the list keeps the vertical space.
- Docs: one sentence in `docs/src/events/table-templates.md`.

### 2. Template card

`RegistrationTemplateCard.vue` takes over the field list of `RegistrationRowCardDialog`: one registration, one
template, read-only.

- Adjacent array columns whose field shares the same list prefix (up to the first `.*`) form one group: labels once,
  then one line per entry, each value through its own column renderer (phone numbers stay tappable).
- Only adjacent columns group: the manager's order is kept.
- Uneven lists leave missing values empty.
- Layout: labels and values in the card's own type and alignment; a fixed 24px column gap; columns as wide as their
  widest value, the last taking the rest, none below 96px (cells wrap first); past that the grid scrolls sideways
  with its labels.
- Values are read entry by entry (`listEntries`): the list first, then each column's remaining path on every entry.
  `valueAtPath` flattens `*` paths, so an answer that is itself a list (checkboxes, a nested list) would otherwise
  shift every later value onto the wrong entry.
- Purged columns never group, so the "data deleted" cell shows; `showIf`/`hideIf` still apply.
- Tests: grouping by prefix, columns split by another column, uneven lengths, purged column inside a group.

### 3. Merge into one sheet

`RegistrationDetailsDialog` gets the chip row and a `templateId?` prop (not a URL parameter).

- Row tap on a phone (`ResultTableInteractiveContent.onRowClick`) opens it with the current template;
  `RegistrationRowCardDialog` is deleted. Larger screens: row click unchanged; "Details" opens the sheet on Overview.
- Outside the registrations page the sheet loads templates and form questions itself when not loaded; chips render
  once loaded, Overview needs neither.
- New strings in all 5 locales; `data-test` on chips and card.

### 4. Docs, tests, #572

- Keep the Overview contact section as is; close #572 pointing here.
- Docs: a short paragraph in `docs/src/events/participants.md` and `docs/src/events/table-templates.md`.
- E2E on a mobile project: open a registration, switch to the emergency contacts chip, assert each name sits next to
  its number.
- Frontend lint, typecheck and unit tests. No backend or schema change.

## Later, only if asked for

- A per-template "show in details" setting, should the chip row grow too long. Not built now: it is one more setting
  to explain, and few templates are expected per event.
