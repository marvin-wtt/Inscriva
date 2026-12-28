# Internal Fields — Design & Plan

**Status:** implemented, all four steps of section 10. Issue [#705](https://github.com/marvin-wtt/Inscriva/issues/705).

**An internal field is something the team notes about each participant: "Arrived", "Paid in cash", "Bus seat". It is created
in one short dialog on the _Participants_ page, filled in with a click, and never seen by registrants.** It replaces
today's "custom fields", which exist only as a typed key in a table column.

**The name** says what matters most: participants don't see them. "Team fields" could be read as fields _about_ the team,
which has a page of its own; "internal notes" doesn't fit a checkbox or a file; "extra columns" sounds as if they belonged
to one list. German: _Interne Felder_.

## 1. Problem

| Today                                                                | Effect                                                                         |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| A field is made by editing a template, adding a column, typing a key | Five steps and a technical term for "I want to tick off who arrived"           |
| The key is the only definition                                       | A typo silently starts a second field                                          |
| Every value is text                                                  | "yes", "Yes" and "x" in one column; can't be sorted or counted                 |
| A field shows only where a template has its column                   | Not in the overview of a participant's details                                 |
| Nothing carries a privacy category                                   | Health notes go into emails and survive "Delete sensitive data"                |
| A cell saves the whole `customData` object                           | Two people filling in different fields of one participant overwrite each other |

## 2. Principles

1. **Start from the task.** People think "I want to tick off arrivals", not "I need a schema". Creation happens where
   they notice the need.
2. **One dialog, no editor.** Two answers, name and type, are enough for a field.
3. **No technical words.** No key, source, renderer or schema in the main path.
4. **One question about privacy, in plain words.** The rest follows by itself.
5. **Nothing here can affect registrants** or their answers, so there is nothing to warn about when creating a field.

## 3. The UI

### 3.1 Main path

> _Settings_ → **Internal fields** → **New field** → name, type, _Add field_

The field is then in every participant's details. A table shows it once it has a column for it, and the column dialog
creates fields too (3.4).

**Entry point.** A page of its own in the event's settings, after the registration form, for those who may edit the event.
Fields belong to the event, not to a table, and are set up once: a button in the _Participants_ header took more room than
it earned, and inside _Edit tables_ they would save at once in a dialog that saves only with _Ok_. Who can't view
registrations, such as an organization's admin, still sets up fields; every field then counts as used.

A field somebody else deletes while _Edit tables_ is open leaves the tables edited there too.

**The list** — also explains the feature the first time:

```
┌ Internal fields ──────────────────────────── ✕ ┐
│ Notes your team keeps about each participant.  │
│ Participants never see them.      Learn more   │
│                                                │
│  ☑  Arrived              Checkbox          ⋮   │
│  T  Travel notes         Text              ⋮   │
│  T  Medication given     Text · Sensitive  ⋮   │
│                                                │
│  + New field                                   │
└────────────────────────────────────────────────┘
```

Empty, it shows the same two sentences, the examples _Arrived_, _Paid in cash_, _Bus seat_ and one button. ⋮ holds
_Edit_, and _Archive_ or _Delete_ (3.3). Archived fields are in a collapsed group at the end, with _Restore_ and
_Delete for good_.

**New field:**

```
┌ New internal field ────────────────────────────┐
│ Name      [ Arrived                          ] │
│                                                │
│ What do you want to enter?                     │
│ [ ☑ Checkbox                                ▾ ] │
│                                                │
│ [ ] Contains sensitive information             │
│     Health, allergies, disability or religion  │
│                                                │
│                          Cancel   [Add field]  │
└────────────────────────────────────────────────┘
```

- **Name** is the existing `TranslatedInput`: one text, translated only if wanted.
- **Choice** opens a list of options below, plain texts.
- **Sensitive** ticked asks _What kind?_ with exactly the four special categories. It then says what follows: _Never
  included in emails. Deleted together with other sensitive data._
- For **Text** without the tick, one line of help: _Don't note health details here unless you tick this._
- **No table is asked for.** Which tables show the field is decided in the tables.

### 3.2 Filling in

| Type     | In the table                                                 |
| -------- | ------------------------------------------------------------ |
| Checkbox | One click toggles it. No edit mode                           |
| Text     | As today: click, type, saves on leaving                      |
| Choice   | Click opens the options; choosing saves. _Clear_ is included |
| Number   | As text, with a number input                                 |
| Date     | Click opens the date picker                                  |
| File     | As today: upload, open, replace, remove                      |

- Saving is quiet: a spinner in the cell and a message only on failure. Ticking off 80 arrivals must not raise 80
  notifications.
- On phones, checkboxes toggle in place too; the others keep today's small dialog.
- **Participant's details:** the overview gets a _Internal fields_ section with all of them, editable in the same way. This
  works for fields that are in no list.
- Without `event.registrations.edit` the values are shown, not editable.

### 3.3 Changing, archiving and deleting

- **Edit** is the same dialog. The type is locked once a value exists, and says why.
- **Out of one list:** remove the column there, as today. The field, its values and its other lists stay.
- **Archive** is what a field with values offers, as for a fund with records (_Finances_), and in line with "hide
  instead of delete" for form questions. It says where the field is used: _Archive "Arrived"? It disappears from 2 lists:
  Check-in, Bus. What your team entered for 34 participants is kept._ Then:
  - its columns are hidden in every list, print and export, but stay in the templates, so _Restore_ brings them back
    exactly as they were;
  - its values are read-only, in the participant's details under _Archived_;
  - it isn't offered for new columns or email placeholders; existing expressions and placeholders keep working;
  - a sensitive field stays sensitive: out of emails, and cleared by _Delete sensitive data_.
- **Delete** is offered directly only for a field without values, such as a typo. If lists show it, they are named and
  lose the column.
- **Delete for good** exists only on an archived field, for data that should never have been collected. It names the lists
  and the number of participants, and removes values, files and columns together. It can't be undone.
- **Removing the sensitive tick** while values exist asks first, with the wording the form editor uses.
- An option that is in use can be renamed (its stored value stays) but not removed.

### 3.4 The advanced path stays

In the column dialog, the source _Custom Field_ becomes **Internal field**: a list of the existing fields plus _New
field…_, which opens the same dialog. Typing a key is gone. Expressions still need the key (`{customData.arrived}`), so
_Edit_ shows it, read-only with a copy button, under _Advanced options_. Existing keys never change.

### 3.5 Why not in the form editor

An earlier draft added a "Team only" page to the registration form editor. Dropped:

- The form editor is the most demanding screen in the app, and far from where the need arises.
- A field for the team inside the registrant's form raises exactly the doubt this feature must avoid: "do participants
  see this?"
- It would have to be hidden from preview, theme, logic, JSON, coverage checks and restricted access, and split off
  again on every autosave.
- What it adds (panels, matrices, conditions) isn't needed for notes on a participant.

## 4. Data model

```prisma
enum InternalFieldType { CHECKBOX TEXT CHOICE NUMBER DATE FILE }

model InternalField {
  id              String        @id @default(ulid()) @db.Char(26)
  eventId         String        @map("event_id") @db.Char(26)
  key             String        @db.VarChar(64)
  label           Json          // Translatable
  type            InternalFieldType
  options         Json?         // [{ value, label: Translatable }], CHOICE only
  privacyCategory String?       @map("privacy_category") @db.VarChar(32)
  archivedAt      DateTime?     @map("archived_at")
  createdAt, updatedAt
  @@unique([eventId, key])
}
```

Values stay where they are: `Registration.customData[key]`, files as `File.field = 'custom:<key>'`.

- **A table, not JSON on the event.** Fields are created and edited one at a time by several people. Rows give a unique
  key and no overwritten lists, and follow the pattern of table templates, tasks and chores. The public event endpoint
  can't leak them, because nothing puts them there.
- **Not SurveyJS JSON.** The set of types is closed, so it can be validated strictly. The issue's reason for SurveyJS,
  reusing the privacy helpers, is met by a one-way projection: `internalFieldsForm(fields): FormJson`. Helpers that need a
  form (`formPrivacyIssues`, `specialCategoryFieldTest`, `extractFormFields`) get that. It is never stored.
- **The key** is generated from the label by the server (`arrived`, `arrived_2`), matches `^[a-z][a-z0-9_]*$` for new
  fields, and never changes. Migrated keys are kept as they are.
- **Stored values:** boolean, string, option value, number, `YYYY-MM-DD`. Empty is always "no key", never `''`.

## 5. Structure

Each layer has one place that knows the types, as an exhaustive `Record<InternalFieldType, …>`: a new type doesn't compile
until every layer handles it.

### common

- `entities/InternalField.ts` — entity, create and update data.
- `form/internalFields.ts` — `internalFieldsForm()`, `internalFieldPath(field)` (`customData.x` or `customFiles.x`, the only place
  that knows the prefixes), `sensitiveInternalFields()`.
- `TableTemplateReferenceChecker` takes the internal fields; `FREE_PREFIXES` goes. A column on a missing field is then
  reported like any other.

### backend

New module `src/app/internalField/` (router, controller, service, validation, resource, audit policy, module):

| Route                                   | Guard                                           |
| --------------------------------------- | ----------------------------------------------- |
| `GET /events/:eventId/internal-fields`  | `event.view`                                    |
| `POST …/internal-fields`, `PATCH …/:id` | `event.edit`, as for the form                   |
| `DELETE …/:id`                          | `event.edit` **and** `event.registrations.edit` |

Archiving and restoring are a `PATCH` of `archived`: they touch no value and no template. `DELETE` answers 409 for a field
that has values and isn't archived, so the rule doesn't rest on the dialog alone.

Deleting removes registration data, and organization admins hold `event.edit` without any right to registrations.
Hence the second permission. No new permission is needed.

Who owns what:

- **`internalField`** owns definitions, keys and their rules. It runs the deletion as one transaction and asks the owners to
  do their part:
  - `RegistrationService.clearInternalField(tx, eventId, field)` — values and files;
  - `TableTemplateService.removeColumns(tx, eventId, path)` — columns, and a `sortBy` on one.
- **`registration`** owns values: `validateInternalValues(fields, values)` in `registration.internalFields.ts`, one Zod schema
  per type.
- **`event`** only copies the fields with an event (`EVENT_COPY_PERMISSIONS`) and creates a preset's.
- **`file`** stays unaware of all this.

**Writing values.** `PATCH` of a registration takes only the changed keys: `customData: { arrived: true }`, `null`
clears. The service merges them into the row under a lock (`SELECT … FOR UPDATE`, as `clearSensitiveAnswersOf` does).
`customFiles` already works this way. An unknown or archived key or a wrong type is a 400. Only submitted keys are checked, so an old
odd value never blocks an edit elsewhere.

**Realtime.** New resource `internal_field` (skill `add-realtime-resource`); a deletion also emits for registrations and
table templates.

**Audit.** Created, updated, deleted, with field names; the deletion with the number of values. Value changes stay
`customData.<key>`, now shown with the field's label.

### frontend

- `stores/internal-field-store.ts`, `services/InternalFieldService.ts` — like the template store.
- `pages/event/settings/InternalFieldsPage.vue` — the list.
- `components/event/internalFields/`
  - `InternalFieldEditDialog.vue` — create and edit; returns the data, saves nothing itself;
  - `internalFieldTypes.ts` — icon and input component per type;
  - `inputs/` — one small input per type: value in, value out, no store access.
- `composables/useInternalFieldValue.ts` — save, loading and error state of one value; the only place that writes one.
- `EditorTableCell.vue` becomes a thin shell: resolves the field, checks the permission, renders the input. Both
  `editor` and `file_editor` columns keep working.
- **Details section:** `RegistrationTemplateCard` with a generated template of all internal fields. No second renderer.
- Print and CSV: yes/no and options as translated text, dates as dates.

## 6. Privacy

| Mechanism               | Change                                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Emails                  | The mail payload carries the fields; sensitive keys are left out at rendering, like tagged answers                |
| Token picker            | New group _Internal fields_, without sensitive ones. They aren't offered at all today                             |
| Delete sensitive data   | Clears sensitive values and files in the same locked step as the answers                                          |
| Deadline and reminders  | `asksSensitive` counts sensitive internal fields, otherwise an event with only those would have no deadline       |
| After the deletion      | Columns and details say _Deleted_, cells are locked, writes are refused (`usePurgedFields`, `notRetentionPurged`) |
| Notice doesn't cover it | Warning in the dialog with a link to the privacy settings, and in the dashboard's `PrivacyComplianceNotice`       |

- **A missing notice entry warns; it does not close registration.** For the form it does, because registrants would
  hand over data without being told. A column added by a team member must not stop the event from taking registrations.
- **Entering values isn't blocked either.** The app never blocks the team's edits over the notice today, only new
  registrations (`eventPrivacyCompliant` guards `POST`). A locked cell would push a health note into an ordinary text
  field or onto paper, where nothing protects it.
- **With registrations already there** the warning says more: a corrected notice reaches only new registrants. Each
  registration keeps the version it was submitted under, so the others have to be told separately, for example by message.
- **Consent isn't checked** for what the team enters, as for team edits today (`docs/src/events/form/privacy.md`). Open
  question for the legal review in `privacy.md` §13.
- **`VIEWER` sees internal fields.** Per-field permissions were dropped in `privacy.md` §6.

## 7. Migration

A co-located `migration.ts` (skill `prisma-migration`) creates the fields per event from:

1. `customData.*` and `customFiles.*` columns: label from the first template in order, type `TEXT` or `FILE`;
2. keys found only in registrations: the key as label.

All are untagged and stay text. Guessing "yes" into a checkbox would change data people typed. Empty strings are
removed.

The old name becomes the key, with two exceptions, which get a new one together with their values, files, columns,
expressions and email templates (the old name stays as label):

- names with a dot, whose values were stored nested;
- names the database takes for the same: differing only in case, accents or trailing spaces, or one used for both a value
  and a file. Files are found by key, so two such fields would share them.

It also rewrites conditions of tables in the older `$name` syntax to `{name}`, for every event: the app no longer reads the
former.

Nothing stops the migration: a self-hosted instance would have no app left to rename a field in.

**After the update** migrated fields are unprotected until someone looks. The _Internal fields_ list shows a one-time note:
_Do any of these hold health details or other sensitive information? Edit them and tick "Contains sensitive
information"._ Until then the dashboard's _Needs attention_ card and the settings entry lead there. Dismissed per event, for the whole team.

## 8. Documentation

Docs stay short and task-based. The word "custom field" disappears from them.

**New page `docs/src/events/internal-fields.md`**, in the sidebar after _Participants_:

> # Internal fields
>
> Keep your own notes about each participant: who has arrived, who paid in cash, who needs a bus seat. Only your team
> sees them; participants never do.
>
> ## Add a field
>
> 1. Open _Event → Settings → Internal fields_ and choose **New field**.
> 2. Give it a name and choose what to enter: a checkbox, text, a choice, a number, a date or a file.
> 3. Choose **Add field**.
>
> Every internal field is in a participant's details. To show one in a table as well, add a column for it.
>
> ## Sensitive information
>
> Tick **Contains sensitive information** for anything about health, allergies, disability or religion. …
>
> ## Good to know
>
> Archive a field you no longer need: it disappears from all lists, its entries are kept, and you can restore it. To take
> it out of one list only, remove the column there. The type can't be changed once something is entered. Copying an event copies
> its fields, not what was entered.

**Changed pages**

| Page                          | Change                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------- |
| `events/participants.md`      | _Custom fields_ becomes two sentences and a link; details section             |
| `events/table-templates.md`   | Source _Internal field_, link instead of `#custom-fields`; expression table   |
| `events/writing-emails.md`    | Internal fields as placeholders, sensitive ones left out                      |
| `events/data-and-deletion.md` | "Delete sensitive data" covers sensitive internal fields                      |
| `events/form/privacy.md`      | One line: what the team notes goes in an internal field, tick it if sensitive |
| `getting-started.md`          | Step 7: one sentence, "Track arrivals or payments with internal fields"       |

The docs home page is by audience, not by feature, so it stays as it is.

**In the app:** _Learn more_ in the list opens `docsUrl('events/internal-fields')`. It is the first contextual docs link, so
add the test that every `docsUrl()` target exists (open step of #172).

**Design docs:** `privacy.md` §5, §6 and §8, and this file's status.

## 9. Landing page

A card of its own: today the feature is half a sentence in _Registration lists you shape yourself_.

- `landing-features.ts`: `{ id: 'internal_fields', icon: 'fact_check', category: 'registration', preview: 'internal_fields',
points: 4 }`, right after the four featured cards. Not featured itself: the wide cells carry the product.
- `FeaturePreview.vue`: new variant, a list with names and a column of checkboxes, the last one just being ticked.
- Texts in all five locales, English:

> **Your team's notes, next to every name**
>
> Tick off arrivals, note who paid in cash, attach a signed form. Only your team sees it.
>
> _Detail:_ Every event has things the registration form doesn't ask. Add a field in seconds, pick a checkbox, a text or
> a choice, and fill it in straight from the list, on the laptop or at the gate on your phone. Everyone on the team sees
> it at once.
>
> 1. Checkboxes, texts, choices, numbers, dates and files
> 2. One tap to tick off an arrival, on the phone too
> 3. Use them in your lists, printouts and emails
> 4. Mark a field as sensitive, and it stays out of emails and is deleted with the health data

In the _registrations_ card, the sentence and point 4 about own columns go, so the two cards don't repeat each other.

**Ship it with the release that has all of point 4.** The page must not promise protection that isn't there yet.

## 10. Steps

Each step is a PR that passes CI. Steps 1 to 4 go out in one release, because after step 1 fields need a definition that
only step 2 lets people create, and a sensitive tick needs step 3 to mean anything.

**1. Foundation.** Model, migration, `common` types and projection, `internalField` module, merged and validated value
writes, copy and preset. The existing cell sends only its own key.

- Tests: archive and restore leave values and templates untouched; delete refused with values unless archived; key generation; projection of every type; validation per type; merge of two keys; migration with shared,
  file-only and orphaned keys; guards, with an organization admin refused on delete; permission snapshot unchanged.

**2. Create and fill in.** Both dialogs, the button, typed inputs, details section, column dialog, print and CSV,
reference checker. Translations in five locales.

- Tests: each input; the dialog per type; a deleted field's column leaving the tables being edited; read-only without permission; quiet save.
- E2E, desktop and phone: create _Arrived_, tick it, reload, see it in the details; archive it with two lists showing it, restore it, both show it again.

**3. Privacy.** Everything in section 6 and the note for migrated fields.

- Tests: a sensitive field is absent from mail, preview and picker; cleared with its file; write after the deletion
  refused; deadline exists with only a sensitive internal field; registration stays open without a notice entry.

**4. Presentation.** Docs, landing page, _Learn more_, presets: the camp's arrival list gets an _Arrived_ checkbox beside
its three text fields, so new events show the feature without anyone looking for it.

**Separately, before all of this:** the lost update when two people fill in one participant exists today. Merging keys
in the service is small enough for a fix of its own; step 1 then builds on it.

## 11. Done when

- Someone who has never used internal fields adds an _Arrived_ checkbox and ticks it, without help, also on a phone. Try it with two or three event managers after step 2, before the texts are translated.
- The main path shows no key, source or display type.
- No path creates a value without a definition.
- A sensitive field gets every protection a sensitive answer gets.
- No registrant-facing response contains an internal field.

## 12. Out of scope

- Conditions, required fields and defaults on internal fields.
- Several files or options per field.
- Changing many participants at once ("all arrived"): the most likely next wish, and easier with typed fields.
- Sensitive internal fields in the dashboard's health summary.
- Encryption at rest of `data` and `customData`: decided against for now, see `privacy.md`, section 6, "Encryption of
  database fields".
