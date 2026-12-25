# Payment requests and reminders

> Status: requests, reminders and the pay page are implemented; providers
> (phase 4) are not. Phase 3 of [payments](payments.md#phases).

Asking accepted registrations to pay, and reminding those who haven't. Each
group's fees already land in a [fund](finances.md#funds), and an account fund
keeps its holder, IBAN and BIC, so the app knows where each registrant should
send money. Today organizers type that into their templates by hand, once per
group, and remind people one at a time.

Providers (phase 4) will add other ways to pay, such as a checkout link. This
design keeps them in mind: templates never name a way to pay, and mails never
carry a provider's own URL.

## The idea in one paragraph

A registration's **payment options** are worked out from its group's fee fund: a
bank transfer to an account, cash into a cash box, and later a provider's
checkout. Mails print them as one pre-rendered block,
`{{ payment.instructions }}`, like `{{ registration.changes }}` today. A
**payment request** records that a registration was asked to pay and by when. By
default a manager sends requests by hand, one at a time or in bulk. An event can
opt in to automation: then the request goes out at acceptance, right after the
confirmation, and, if reminders are switched on too, an hourly job reminds
overdue registrations until they have paid, up to a limit. The platform never
asks anyone for money unless a manager chose to.

## Payment options

```ts
// common/src/domain/payment/options.ts
type PaymentOption =
  | { kind: 'bank_transfer'; holder: string; iban: string; bic: string | null }
  | { kind: 'cash' }
  // phase 4: the pay page creates the checkout when it is opened
  | { kind: 'checkout'; provider: string };
```

- **Resolved, never stored.** `PaymentOptionResolver.forRegistration()` reads
  the group's `FinanceFeeFund`. A registration without a group, or a group
  without a fee fund, falls back to the first active fund. Archiving a fund
  hands its groups on, so the resolved fund is always active.
  - The event chooses its **methods** (`PaymentCollection.methods`), for every
    group; until then they follow the kinds of its fee funds.
  - `bank_transfer` needs an **account with an IBAN** as the group's fund.
  - `cash` (pay at check-in) is offered whatever the fund.
- **No options, no payment mail.** A request that can't say how to pay helps
  nobody, so neither the job nor a manager sends `payment_requested` or
  `payment_reminder` to a registration whose list is empty:
  - An automatic request at acceptance is skipped; the registration shows up
    under _Not requested_ and is asked by hand once bank details are added.
    Reminders pause the same way if a fund later loses its IBAN.
  - The manual actions are disabled for it, saying why and linking to the fund.
    A bulk request sends to the others and reports how many it skipped.
  - Settings warn per group (see [UI](#ui)).
  - In `registration_confirmed` and `registration_waitlist_accepted`, which are
    sent anyway, `instructions` renders empty.
- **A list, not one value.** A fund linked to a provider account (phase 4)
  offers `checkout` _and_ `bank_transfer`, since the provider pays out into the
  same account. The resolver is the only place that decides this, so adding a
  provider is a new `PaymentOptionSource`, not a change to mails or jobs.
- Every option is paired with the amount still open, the currency, and the
  registration's `paymentReference`. The reference is printed with every option,
  including cash, so receipts match.

## Mail templates

Two new triggers, both registration templates (per group, pausable, with
attachments, with defaults in every preset):

| Trigger             | Sent                                                   |
| ------------------- | ------------------------------------------------------ |
| `payment_requested` | once, when the request is made (see [Timing](#timing)) |
| `payment_reminder`  | when a request is overdue, up to the limit             |

As with every trigger, a template that exists and isn't paused is needed: no
template, no mail. Unlike other triggers, that alone doesn't send anything. The
presets ship both templates, so an active template is no sign of intent.
**Automatic sending is switched on in the [timing](#timing) settings**, and both
must hold. Presets follow the same rule and never turn automation on.

Their context gains a `payment` block. The amount fields already exist for
`payment_received`; the rest is new:

```ts
payment: {
  outstanding, outstandingWithCurrency,   // what is still open now, in total
  requested, requestedWithCurrency,       // what this request still asks for (a deposit's part)
  dueOn,                                  // formatted in the reader's language
  reminderNumber,                         // 1, 2, … ; empty on the request
  instructions,                           // pre-rendered HTML, see below
  bankTransfer: { holder, iban, bic } | empty,  // for organizers who lay it out themselves
}
```

- **`instructions`** is the recommended token, and the presets use it. It
  renders every option in the reader's language: a table with holder, IBAN, BIC,
  amount and reference for a transfer; one line for cash; a button for a
  checkout. It is built like `changes.markup.ts`, with escaped values and inline
  styles. When providers arrive, existing templates show the new button without
  anyone editing them.
- `outstanding`, `dueOn`, `reference` and `instructions` are also offered in
  `registration_confirmed` and `registration_waitlist_accepted`. Organizers who
  want a single mail can then put the instructions in the confirmation and
  delete the request template.
- The editor's variable picker offers the new tokens only for these triggers, as
  it does for `payment_received` now (`RegistrationEmailEditor.vue`).

## Payment request

```
PaymentRequest  id, registrationId (Cascade), amount?, dueOn, requestedAt,
                remindedAt?, reminderCount, accessTokenHash?, createdByUserId?
```

- **Created when the request mail is queued**, whether by the job or by hand. A
  registration has one request, or several when a manager asks for a
  [deposit](#deposits) first. The latest is the **current** one; earlier ones
  are history and no longer reminded.
- **`amount` is null for "everything that is open"**, the usual case. Then the
  request holds no money: the amount is always read live from the
  [balance](payments.md#ledger), so a changed amount due or a partial payment
  shows up in the next reminder by itself.
- **Not an accounting record.** It is deleted with its registration (no snapshot
  or retention), and nothing financial points at it.
- `dueOn` is a calendar date in the event's time zone. It can be moved for one
  registration (an agreed extension). That moves the next reminder with it but
  keeps `reminderCount`, so an extension never adds reminders.
- **Overdue** is derived: the current request's `dueOn < today`, accepted, and
  its target not reached. The fees projection adds it; it is not a new balance
  status, so `paymentBalance()` stays as it is.
- Phase 4 adds nullable provider columns (the open checkout's id and when it
  expires), as `payments.md` already does for `Payment`.

### Deposits

A manager can ask for part of the fee first, e.g. €100 now and the rest a month
before the event, by giving the request an `amount`.

- **Targets, not allocations.** Each request has a target: the sum of every
  fixed `amount` requested so far, or the full amount due when `amount` is null,
  capped at the amount due either way. Money paid beyond the deposits asked for
  so far is added to a new deposit's `amount`, so it always asks for the full
  deposit. It is reached when the registration's
  total paid reaches it. No payment is assigned to a request, so recording
  payments stays exactly as it is, and overpaying the deposit simply counts
  towards the rest.
- **A met full request stays met.** `askedTotal` keeps the amount due its mail
  last named, and drops with the amount due, so an amount due raised after it
  was paid is _not requested_, never overdue. While the request is open, it follows the amount due.
- **A fixed amount or a percentage, stored as an amount.** The manager enters
  either, e.g. €100 or 20% of the fee. A percentage is worked out per
  registration when the request is made, rounded to whole currency units, and
  capped at what is still open; `amount` always holds the result. It is not
  recalculated if the amount due changes later: the deposit stays what the mail
  said, and the rest picks up the difference.
- **The rest** is a later request without `amount`. Requesting it while the
  deposit is still open is allowed: the new request is current and asks for
  everything that is open.
- **Mails** show what this request still asks for (`payment.requested`: target −
  paid) beside the total `outstanding`. They are equal for a normal request.
  `instructions` and the pay page use the requested amount.
- **Automation only makes full requests.** A registration that already has a
  deposit request is not requested again by the job; the manager asks for the
  rest. Reminders do follow the current request, deposit or not, and start
  counting again on each new request.
- A bulk deposit only asks registrations never asked before (`ALREADY_ASKED`
  otherwise), so repeating it for newcomers doesn't add up.
- Not included: deposit settings that the job applies automatically, and
  instalment plans with several dates set up in advance. Both build on the same
  targets if they are ever wanted.

## Timing

Per-event settings, in a new `PaymentCollection` row (eventId PK). It is kept
apart from `EventFinance`, which only hands out numbers. Defaults are shown in
brackets:

| Setting                | Meaning                                                    |
| ---------------------- | ---------------------------------------------------------- |
| `methods`              | the ways to pay offered [what the fee funds can take]      |
| `autoRequests`         | request payment at acceptance [off]                        |
| `dueRule`              | `AFTER_REQUEST`, `FIXED_DATE` or `BEFORE_START` [first]    |
| `dueDays`              | days after the request, or before the start [14]           |
| `dueDate`              | the fixed date, for `FIXED_DATE`                           |
| `minDueDays`           | the due date is never sooner than this after a request [7] |
| `autoRemindersSince`   | when automatic reminders were turned on; `null` = off      |
| `reminderAfterDays`    | first reminder this long after the due date [3]            |
| `reminderIntervalDays` | then every this many days [7]                              |
| `maxReminders`         | at most this many automatic reminders [2]                  |

- **Both are opt-in, separately.** Manual requests and reminders off are the
  defaults for every event, new or existing, and no preset changes them. The
  due-date settings apply to manual requests too (as the prefilled due date).
  Reminders work with either: an organizer can request by hand and still let the
  job chase overdue requests. The API exposes `autoReminders` as a boolean;
  storing the time it was turned on means requests already long overdue are
  counted from then, so switching it on doesn't mail them all at once.
- **Automatic requests go out at acceptance**, after the confirmation mail, and
  only if the registration has no request yet. There is no delay setting: a
  cancellation window is better served by requesting by hand.

- **The job** (`payment-reminders`, hourly at `:10`, like `task-due-reminder`)
  sends reminders only, with automatic reminders on: current requests that are
  past the next reminder date, below the limit, and short of their target. It
  sends only between 09:00 and 20:00 in the event's time zone, so nobody is
  mailed at night; what falls due outside waits for the next morning. Each send
  updates its `PaymentRequest` row in the same transaction as the queueing, so a
  retried tick never mails twice.
- **The balance is checked when sending, not when scheduling.** A payment
  recorded an hour ago stops the reminder. Registrations that owe nothing
  (`NOT_REQUIRED`, a `null` amount due) are never asked.
- **Stops by itself** when the registration is no longer accepted, once the
  event has ended, when the event is archived or its registration data purged,
  and while the organization is unverified, following the rule that
  outward-facing actions are gated.
- **A bounce doesn't stop it.** A full mailbox bounces too and may take the next
  mail, and `maxReminders` caps the attempts. The fees view shows the bounce, so
  someone can phone instead.
- **Due dates follow the event.** With `FIXED_DATE` or `BEFORE_START`, people
  accepted months ahead all pay by the same date, and `minDueDays` keeps a late
  acceptance from getting a date already past or only days away: the due date is
  the later of the rule's date and request + `minDueDays`.
- **Switching automation on never mails a backlog.** Automatic requests only
  reach registrations accepted after the switch, and reminders only count from
  the switch: a request that was already overdue gets its first reminder
  `reminderAfterDays` after reminders were turned on. The rest are left to the
  manual actions, e.g. **Request payment from N registrations**, a single
  confirmed bulk action.

## Manual actions

In the fees view, for one registration or a selection:

- **Request payment** creates the request (due date prefilled, editable) and
  sends `payment_requested`. It asks for everything open, or, with **Ask for a
  deposit**, for a fixed amount or a percentage of each fee. A percentage suits
  bulk requests, where fees differ between groups and discounts; either way the
  amount is capped at what each registration still owes. Sending again with
  nothing changed re-sends the current request without making a new row. Each
  request is stored under the registration's lock, so overlapping bulk runs
  can't ask twice.
- **Send request again** mails the open request as it is, deposit or not: same
  due date, no new row. For a corrected address; once overdue, the reminder
  takes its place. _Send again_ in the message history does the same,
  or sends the reminder, which counts; both are refused when nothing is open.
- **Send reminder** sends `payment_reminder` now and counts it. Only once
  overdue, as the mail says.
- **Copy payment link** of an open request, to pass on another way than by mail.
  Fetched on its own, never part of the fees: more roles read those.
- **Change due date**.

All five need the new permission `event.payments.request` (`DIRECTOR`,
`TREASURER`), which also covers the settings. The treasurer can already see the
contact email in the [fees projection](payments.md#treasurers-view), so mailing
about a payment stays within what that role sees. The permission is added with
the `add-permission` skill.

Audited on the registration as `payment_requested`, `payment_reminded` and
`payment_due_changed`, with dates and counts but no amounts beyond the
outstanding one. `registration_fee` realtime updates carry the request state.

## UI

- **Payment settings page** (_Settings → Payments_, for those holding
  `event.payments.request`, also linked beside _Fee funds_ in the income tab):
  the timing table above. The due date settings always show, since manual
  requests start from them; the reminder settings once reminders are on. A **preview per group** shows its fund and what the
  mail will say, e.g. "Bank transfer to DE89 … 3000 (Verein e.V.)", "Cash at the
  event", or a warning that the group's fund has no bank details. Beside it,
  _Change fund_ opens the _Fee funds_ dialog (another fund, or a new one), and
  _Add bank details_ the current fund. It also links to the two
  templates and says whether each is active, and warns when a switch is on but
  its template is missing or paused, since nothing would be sent.
- **Fees view**: the row shows "requested 3 Jan, due 17 Jan", "deposit €100
  paid, rest not requested" or "overdue, reminded 2×", or "no payment details"
  when its fund offers no option. New filters **Not requested** (accepted and
  owing more than has been requested, so a paid deposit with the rest not yet
  asked for is included) and **Overdue**, each with a count. A bar above
  the list requests everyone not requested yet, whatever the filter. The details dialog shows the request history from
  `MessageDelivery`.
- **Dashboard, preparation phase**: the readiness card (beside rooms and
  program) gains a **Fees paid** row, settled / owing accepted registrations,
  linked to the fees view. It shows progress whatever way the organizer
  collects, requests or not, so it never nags about a feature they don't use.
  Shown with the fees permission, like the existing fee items.
- **Dashboard attention card**: overdue requests and bounced requests. Both
  exist only once a request was sent. There is deliberately no "not yet
  requested" item: with manual as the default it would fire for every paid
  event, including those that collect another way.

## Pay page (phase 3b)

`/pay/:token`: a public page per request, linked from its mails. It shows the
event, the name, what is open, the due date, and the options. A transfer also
gets an **EPC QR code (GiroCode)**, which most European banking apps can scan.

- The token is the request's id with a 128-bit signature of it
  (`payment-link.ts`), so nothing is stored and every reminder carries the same
  link. It shows nothing beyond the fees projection's name and amounts and
  authorizes nothing else. It dies with the request.
- A transfer quotes `transferReference`: the reference, then the event's
  `referenceText` or else its name, at most 40 characters and only those every
  SEPA bank takes. Lists, exports and matching use the reference alone.
- It outlives archiving, which only tidies an event away, but not the purge of
  the registration data or an organization losing its verification.
- The page shows where the registration's payment stands **now**, whichever
  request its link came with: open, settled or closed (no longer accepted).
- `{{ payment.instructions }}` ends with the link once there is a request.
- **This is where providers attach.** In phase 4, "Pay online" creates the
  checkout when clicked and redirects to it. Mails link to the pay page, never
  to a checkout URL, because a checkout expires in hours while a reminder goes
  out weeks later. One reminder can then offer a link, a transfer, or both, and
  still work.

## Phases

1. **Requests and reminders**: options from funds, the `instructions` block, the
   two triggers with preset templates, `PaymentRequest`, `PaymentCollection`
   with both automations off by default, the job, manual actions, the
   permission, the fees-view state and filters, the readiness row, and docs
   (`docs/src/…/payments`).
2. **Pay page with GiroCode** (3b).
3. **Providers** ([payments.md](payments.md#providers-later)): a
   `PaymentOptionSource` per provider, checkout from the pay page, and webhooks
   that record `Payment` rows through `PaymentService`. Recording them already
   stops the reminders.

## Out of scope

Automatic deposits and instalment plans (see [Deposits](#deposits)), dunning
fees, invoices, per-group timing (groups differ in templates and funds, not in
the schedule), SMS, and matching bank statements automatically.

## Decisions

- **One mail or two?** Two: the request stays its own mail, also when sent
  automatically at acceptance. Organizers who want one mail put
  `{{ payment.instructions }}` in the confirmation.
- **Waitlisted and pending registrations** are never requested; a deposit before
  acceptance is out of scope.
