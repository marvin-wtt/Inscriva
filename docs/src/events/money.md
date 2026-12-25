# Money

Inscriva keeps track of what each registration owes and what came in, and of
what the event spent. It's not a payment provider or accounting software:
**there are no online payments**. Registrants pay by bank transfer or in cash,
and the team records it. Exports take it from there to your bookkeeping.

All amounts are in euros for now.

## What a registration owes

When someone registers, the form calculates their price: the event's price for
their [group](./groups), plus or minus what their answers add (see
[Prices](./form/prices)). The registration stores it, and **it never changes by
itself**: a later change to the price, the form or the answers doesn't affect
what an existing registration owes.

To charge someone a different amount, such as a hardship discount, **adjust
the amount due** for that registration, with a note saying why. You can reset
it to the original amount later.

## Payment references

Every registration gets a **payment reference** such as `K7MX-0042`: a code for
the event and a running number. Add it to your emails along with the price
(both are variables in the email editor) and your bank details, and ask people
to use it as the transfer's description. Matching the bank statement to
registrations then doesn't depend on who paid, which is often a parent with
another name, sometimes for several children at once.

[Payment requests](#asking-for-payment) add the event's name after it, such as
`K7MX-0042 Summer Camp 2027`, or a text of your own from _Settings → Payments_.
Only the reference matters for matching.

## Recording payments

_Finances → Income → Registration fees_ lists every registration with what it
owes and its status:

| Status          | Meaning                        |
| --------------- | ------------------------------ |
| **Nothing due** | The registration costs nothing |
| **Unpaid**      | Nothing received yet           |
| **Partly paid** | Something received, not all    |
| **Paid**        | Fully paid                     |
| **Overpaid**    | More received than owed        |
| **Refunded**    | Everything paid was given back |

Search by name or payment reference and open a registration to:

- **Record a payment**: amount, method (bank transfer, cash or other) and the
  date it arrived. Several payments per registration are normal, such as a
  deposit and the rest.
- **Refund** money that went back, once it's sent. You say whether it lowers
  what the registration owes (a cancellation) or not (an overpayment returned).
- **Adjust the amount due.**

Mistakes are corrected by deleting the entry and recording it again. Every
step is recorded in the audit log.

## Asking for payment

Nothing asks anyone for money unless you do. In the registration fees, open a
registration and choose **Request payment**, or use the button above the list to
ask everyone who owes more than they were asked for. Pick a group first to ask
only that group. You set the due date and can ask for a [deposit](#deposits).
Each gets the _Payment requested_ [email](./automated-emails) with how to pay.

The email also links to a **payment page** with the amount still open, the due
date and the ways to pay, including a QR code for banking apps when the amount
is in euros and the account has a holder. It always shows the current state, so
once a payment is recorded it asks for nothing more. It keeps working when you
archive the event. Anyone with the link can open it.

In _Settings → Payments_ you choose the **ways to pay**: bank transfer, cash at
the event, or both. A transfer goes to the account of the group's
[fee fund](./finances#funds). **A group without a way to pay gets no payment
email**, for example when its account has no bank details. The page warns you, and
shows which fund each group's fees go to: you can choose another there, or create
one.

The same page has two switches, both off by default:

- **Request payment on acceptance**: the request goes out right after the
  confirmation, with the due date you set there.
- **Remind overdue payments**: reminders after the due date, at most as many as
  you set, between 9:00 and 20:00, until paid.

The **Overdue** filter lists requests past their due date. From a
registration you can also change the due date and, once it is overdue, send a
reminder by hand. If you raise the amount due after everything was paid, the
difference shows up under **Not requested**.

If an email bounces at every address of a registration, its fees show it. Correct
the address, then use _Send request again_ there; once overdue, send a reminder
instead. A reminder sent again from the messages counts towards the limit too.
_Copy payment link_ lets you pass the payment page on yourself, for
example in a chat.
Automatic reminders continue, since the cause may pass, such as a full mailbox.

### Deposits

A deposit is a fixed amount or a share of the fee, never more than is still open.

- **The rest is not requested automatically.** Send another request without a
  deposit when it is time; until then the registration stays under **Not
  requested**.
- **Deposits add up.** From the button above the list, a deposit therefore only
  goes to registrations never asked to pay before, so you can repeat it for those
  accepted later. Ask for a second deposit from the registration itself.
- **Request payment on acceptance** always asks for the full amount. Leave it off
  to start with a deposit.
- With several currencies in one request, the deposit can only be a share of the
  fee.

## Who sees what

| Role                | Registration fees                                   |
| ------------------- | --------------------------------------------------- |
| Director, treasurer | Everything: record, refund, adjust, request payment |
| Coordinator         | See and record payments                             |
| Viewer              | See                                                 |
| Counselor           | Nothing                                             |

Treasurers see fees **without the registrations' answers**: name, contact
email, group, status, payment reference and amounts, nothing else.

## Expenses, income and payouts

The rest of _Finances_ covers what the event spends:

- **Expenses**, each with its receipt, category and who paid it;
- **Income** besides the fees, such as grants and donations;
- **Balances and payouts**: who paid for the event out of their own pocket,
  who got money in advance, and what's still owed to them.

Coordinators and counselors record their own expenses; directors and
treasurers see and settle everyone's.

## Good to know

- **Pending and waitlisted registrations owe their amount too**, since they may
  still be accepted, so a deposit isn't an overpayment. Totals and the
  _still owing_ count only accepted registrations.
- **Deleting a registration that paid** asks what happens to the money first:
  refund it, or keep it, for example as a cancellation fee. Only directors and
  treasurers can decide that.
- **Deleting all registrations** for data protection reasons always goes
  through; settle open fees before. The payments keep the payer's name.
- **Deleting the event deletes its payments and expenses.** Export the
  finances first.
- **The price variable in emails is the price quoted at registration.** An
  amount you adjusted by hand isn't in it; tell the person yourself.
