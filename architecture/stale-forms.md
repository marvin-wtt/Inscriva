# Stale forms: what the form showed is what is stored

A registration stores the server's values: `Registration.quotedAmount` and
`Registration.proofRecords`. They must be what the person saw. The form can
change while it is open, though: the editor autosaves, and live forms get
edited while registration is open. And the browser and the server could
render or calculate differently. So every submission carries what the form
showed, and the server compares it before storing anything.

Markers as in `privacy.md`: **[implemented]**, **[planned]**, **[review]**.

## Why not just reject every difference

Comparing two separate renderings fails whenever anything makes them differ:
a SurveyJS update, a new placeholder, a function reading the clock. Rejecting
on every difference turns such a bug into an event nobody can register for.
Accepting it instead is no option either: submitting a registration and
getting an automatic confirmation is an accepted contract, which is hard to
undo. So a difference is handled by what it touches:

| Difference                | Why                                                         | Result                        |
| ------------------------- | ----------------------------------------------------------- | ----------------------------- |
| Form version              | The organizer changed something                             | Refused, the person reloads   |
| Price                     | Nobody may be bound to an amount they were not shown        | Refused, the person reloads   |
| Wording of a proof record | Still a registration; a person has to look before accepting | `PENDING`, flagged for review |

## What the form sends

`RegistrationCreateData.displayed` (`RegistrationDisplayed`, common), all
untrusted and only ever compared:

| Field         | What it is                                                                 | Made by            |
| ------------- | -------------------------------------------------------------------------- | ------------------ |
| `formVersion` | `EventDetails.formVersion` as it was when the form was opened              | the server, echoed |
| `proof`       | The wording of every proof record, without answers (`proofWordings`)       | the browser        |
| `total`       | The amount due, in minor units. **Never an amount**: not stored or charged | the browser        |
| `waitingList` | `{event.waitingList}` as the form showed it, if the form reads it          | the browser        |

- **[implemented]** `formVersion` (`formVersionOf`, `event.form-version.ts`)
  hashes the form JSON and the event data it shows or computes with
  (`setVariables`, file links, `computeAmountDue`): name, dates, ages,
  organizers, prices, currency, location, and the files in every slot the form
  links to (`formFileSlots`), with all that decides which one is served. Not the waiting list, which
  changes as any group fills up and most forms never read.
  The registration page sends the version it was **opened** with: a
  refetched event updates the form's variables, never its questions.
- **[implemented]** `proof` holds the texts themselves, not a hash: the
  server can store the browser's copy next to its own for the review, and
  the browser needs no `crypto.subtle`, which only exists on HTTPS. Its size
  is limited (300 records, 10 000 characters a text), and it holds no answers.
- **[implemented]** `total` is sent whenever the form computes one, shown or
  not.
- **[implemented]** `waitingList` is sent only by a form that reads
  `{event.waitingList}` (`readsWaitingList`: the name anywhere in the form
  JSON, any case, as SurveyJS matches it). It is the current value, which
  follows a refetched event.

Each part is optional: what is not sent is not compared (API clients,
managers' forms).

## What the server does

`checkDisplayed` (`registration.displayed.ts`), in `createRegistration`,
before anything is written. Nothing answers 500:

- **[implemented]** Another `formVersion`: 409 `REGISTRATION_FORM_CHANGED`.
  The form shows _This form was updated_ with a _Reload page_ button. The
  reloaded form is empty and starts on its first page, so the person goes
  through the new one; answers are not carried over, which would also carry
  stale values of removed questions into the registration.
- **[implemented]** Another `waitingList` than the server resolves for the
  registrant's group (`eventGroupFields`): 409 `REGISTRATION_FORM_CHANGED`
  too. Only that group filling up or freeing a place interrupts anyone, and
  only on forms that show it.
- **[implemented]** Same version, another `total`: also 409
  `REGISTRATION_FORM_CHANGED`, so a change the version missed is fixed by
  reloading, and logged as an error with both amounts, so a bug is reported
  at once.
- **[implemented]** Same version, other proof wording (`differingProofPaths`):
  the registration is saved as `PENDING` whatever the confirmation mode, with
  the browser's copy in `displayedProofRecords`; its presence is the flag.
  Logged as an error with the record paths, **never their texts**:
  placeholders put personal data into them ("May {first_name} swim?").

One message for every refusal, on purpose: whatever changed, the fix is the
same, and the reloaded form shows the current price and wording.

## Statuses

- **[implemented]** Only the submission is decided by the system; afterwards
  the team decides. Automatic mode:

```mermaid
stateDiagram-v2
  state VALIDATION <<choice>>
  state PROOF_CHECK <<choice>>
  state CAPACITY_CHECK <<choice>>

  [*] --> VALIDATION: Submitted
  VALIDATION --> [*]: Refused, form or price changed
  VALIDATION --> PROOF_CHECK: Form unchanged
  PROOF_CHECK --> CAPACITY_CHECK: Proof texts match
  PROOF_CHECK --> PENDING: Proof texts differ, flagged
  PENDING --> ACCEPTED: Team accepts
  PENDING --> WAITLISTED: Team waitlists
  CAPACITY_CHECK --> ACCEPTED: Place free
  CAPACITY_CHECK --> WAITLISTED: Group full
  WAITLISTED --> ACCEPTED: Team accepts
```

- **[implemented]** Manual mode: every submission that is not refused is
  `PENDING`, flagged if the proof texts differ. The system never decides the
  waiting list there: the organizer selects.
- **[implemented]** Places, participants only, counted alike in both modes:
  every registration (accepted, pending, waitlisted) holds one, so a place
  freed while people wait stays theirs, and the public page never shows
  places that applications already hold. The review instead counts the
  group's accepted participants against its limit (`placesLeftToAccept`):
  _Accept_ is the primary action while places are left, _Put on waiting
  list_ once they're gone.
- **[implemented]** Accepting is always a team action, in the review dialog
  (`RegistrationReviewDialog`) for pending registrations. A full group is a
  warning, not a stop. A flagged registration leaves `PENDING` (accepted or
  waitlisted) only with `confirmProofMismatch`, which the server requires (409
  `REGISTRATION_REVIEW_REQUIRED`), so no screen or bulk action skips it. That
  decision is the review: later changes need no confirmation, and the status
  column marks only pending ones. The proof keeps the browser's copy for good,
  as part of the registration's history.
  `PENDING → WAITLISTED` sends the waiting-list email.
- **[implemented]** The review and the proof dialog show the server's
  records with the browser's copy beside each differing one, labelled as
  what the browser showed: it is the registrant's browser's claim, not
  proof.

## Notifying the team

**[implemented]** The mail to the event's contact address
(`RegistrationNotifyMessage`) has one text per status the registration
starts in, so the contact sees whether they have to act:

| Status       | Subject                              |
| ------------ | ------------------------------------ |
| `ACCEPTED`   | New registration                     |
| `WAITLISTED` | New registration on the waiting list |
| `PENDING`    | Action required: new registration    |
| flagged      | Check before accepting               |

A flagged registration gets its own text: the wording the person saw
differs from what was saved, so they must be contacted before accepting. In
automatic mode this is the only way a registration starts pending, so the
contact must not mistake it for routine.

## Keeping it rare

**[implemented]** Every saved change interrupts everyone filling in the form.
While registration is open, the form editor shows a standing warning in its
toolbar (`liveFormNotice.ts`): every change it saves makes registrations in
progress invalid.

## Rendering alike

A matching version only helps if both sides then render the same:

- **[implemented]** Proof text is compared before Markdown: the client adds a
  renderer the server does not have (`addMarkdownRenderer`).
- **[implemented]** Placeholders render alike everywhere (`setVariables`):
  dates from the naive digits in UTC, one kind of space only
  (`uniformSpaces`).
- **[implemented]** A file link (`{_file.rules}`) is written by one resolver
  on both sides (`prepareEventSurvey`, `fileSlotPath`).
- **[implemented]** A file link names its slot, not the document behind it,
  so the files of every slot the form links to are part of the version
  (#736): replacing one interrupts registrations in progress, and the files
  page warns while registration is open. On submission, each file a proof
  text links to is kept with the registration (`linkedProofFiles`, picked
  from the same slot files the version was computed from).
- **[implemented]** Prices come from one calculation (`computeAmountDue`).
- **[implemented]** Choices in random order can't be set: each side would
  shuffle differently. The editor offers `choicesOrder` without `random`,
  and migration `20261210130000_no_random_choice_order` resets stored forms.
- **[implemented]** `{event.logo}` is resolved on the server too
  (`eventLogoUrl`, `event.util.ts`).
- **[review]** SurveyJS's clock functions (`today()`, `age()`) are left
  alone: forms use them in ordinary places (`max: today()` on a birth date).
  Browser and server only disagree while a deadline or birthday falls between
  their two dates, for an hour or two once. Then a price is refused (a reload
  fixes it once the day turned on both sides) or a text is flagged.

## Not covered

- **[review]** The event's logo is a form variable but not part of the
  version: replacing it should not interrupt anyone.
- **[review]** A placeholder that fills a sensitive answer into proof
  wording ("give {first_name} {medication}") keeps that answer in the
  record. Proof texts are SurveyJS's own output, never processed by us, so
  this is the organizer's choice: the _Keep as proof_ help and the docs say
  a kept text must not fill in sensitive answers.
