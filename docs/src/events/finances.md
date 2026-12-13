# Finances

_Event → Finances_ records what the event spent and took in, who paid for what
out of their own pocket, and who is still owed money, so the bookkeeping after
an event takes an evening rather than a weekend. It isn't accounting software:
no double-entry bookkeeping, VAT or tax reports. It produces the exports your
treasurer's own tools take from there.

The page has four tabs: **Expenses**, **Balances**, **Income** and **Summary**.
Registration fees are explained in [Money](./money).

## Expenses

_Add expense_ is made for the till: from a phone, with a photo of the receipt.
An expense records:

- **Amount** and **Paid on**; **Paid to**, such as the shop;
- **Paid by**: a team member, someone else by name, or one of the event's
  [funds](#funds) (the cash box or the association's account);
- **Category**, **description** and an optional note;
- the **receipt**: one or more files, and the receipt date.

Where receipt scanning is set up, _Add expense_ starts with the receipt: take
a photo or pick a file, and the amount, date and shop are read from it. Check
the values marked _read from the receipt_ before saving. What you have typed
already is kept. For a long invoice, add a photo of each page: the next pages
are read until the total is found, up to three files. _Enter manually_ skips
this, for a receipt that is still to come or a refund.

Each expense gets a **receipt number**. Write it on the paper receipt and keep
the paper: the paper receipts and the export are the records, the files only a
convenient copy. Numbers are never reused; a deleted receipt leaves a gap.

- **Receipt still to come**: leave the receipt date empty, and the expense is
  flagged until it arrives.
- **Not paid yet**: an invoice to pay later. It's flagged, and the dashboard
  lists it under _Invoices to pay_.
- **Paid in another currency**: record the amount on the receipt in its
  currency as well as what it cost in euros.
- **Refunds**, money coming back for a purchase, such as a returned item, are
  recorded as an expense of type _Refund_.

Filters find receipts still to come, unpaid invoices, missing files and
expenses without a category.

## Balances and payouts

When team members pay for the event themselves, the event owes them. A
person's **balance** is what they paid, minus refunds they received, minus what
was paid out to them, plus what they paid back. Expenses paid from a fund
don't move anyone's balance.

- **Pay out** settles a balance, fully or in part. **Receive** records money a
  person pays back, for example change from an advance.
- A payout can be created **before the transfer**, as _To pay_, and marked as
  paid once the money has gone.
- An **advance**, a payout before any expense, makes the balance negative
  until the receipts come in.

### Payout slips

Every payout has a **slip** with its own number (such as `P1`): the person's
receipts, earlier payouts, this payout and the balance after it, and their
declaration that the expenses are genuine. They **sign it on screen**, on your
device or their own (full screen on phones), or on paper, which you scan and
upload. _Print slip_ prints it.

A slip is **fixed when it's created**. If one of its receipts changes later,
the payout is marked _Outdated_ and can no longer be signed: undo it and create
a new one. A payout that's already paid keeps its slip; the difference is
settled with a new payout.

The slip is written in the **language** you pick when creating the payout, by
default your own. Until it's signed, _Document language_ in its details can
switch it to another; the figures stay the same.

## Funds

An event starts with one fund, _Shared funds_. If its money is kept in several
places, such as a cash box and the association's account, add a fund for each
under _Funds_ in the finance menu, named in each of the event's languages. With
more than one fund, every expense paid by a fund, payout, income and fee payment
names the fund the money went into or came out of.

- An **opening balance** is money already in the fund when the records start.
  It counts only in that fund, never as income.
- **Fees by group**: _Fee funds_, next to _Participation fees_ on the income
  tab or in the fee ledger's menu, sets the fund each group's fee payments land
  in. You can still change it for a single payment. If payments already went to
  the wrong fund, the same dialog moves them: it lists each group's payments by
  fund, and you tick the ones to move. Changing a group's fund ticks the
  payments of its old fund for you.
- The _Balances_ tab shows what each fund holds and how it got there.
- A fund is a **cash box** or an **account**. An account can keep its holder
  and IBAN, which are printed on transfers into it.
- **Transfer** records money moved between two funds. Each transfer has its own
  number (such as `T1`), can hold documents like an ATM receipt, and has a
  **slip** to print:
  - between two accounts it's a **bank transfer**. Leave the date empty while
    it's still _to transfer_ and use _Mark as transferred_ once the money has
    gone; only then does it count in the funds. The slip shows the receiving
    account and a reference for online banking.
  - with a cash box it's a **cash handover**, dated straight away. The slip has
    lines for whoever handed over and received the money to sign.
    Like a payout slip, it's written in the language picked when recording the
    transfer; _Document language_ in its details changes it at any time.
- **Balance out** on a fund's card prefills a transfer that brings it to zero:
  what it holds goes to another fund, or another fund covers its deficit. Pick
  the other fund and check the amount before saving.
- A fund with records can be archived, an unused one deleted.

## Income

The _Income_ tab shows the [registration fees](./money#recording-payments)
received, per group; open them to record payments. _Record income_ adds other
money coming in, such as grants and donations, each with its own number for
filing the letter or receipt.

## Summary and export

**Summary** shows the result: income against expenses, totals per category and
group.

**Export for the treasurer** downloads every expense with its receipt number,
category and payer, the payouts, the transfers, each fund's balance and totals
per category, as XLSX or CSV. A
second export downloads all **receipt files** as a ZIP, named by receipt number,
in one folder or one per category group.

## Settings

_Finance settings_ hold the categories (with groups, captions and an archive),
the number prefixes of payouts, income and transfers, and whether expenses
without a category are flagged. Categories, funds and prefixes are copied when
the next event is created from this one. A prefix is fixed once the first
document with it exists, so printed documents keep matching.

## Locking the finances

Once the figures have been handed in — to a funder, an association or anyone
else — lock the finances in _Finance settings_, so the records keep matching
what was submitted. While they are locked, **nobody** can add, change or
delete:

- expenses, including their category, payer and receipt files
- income
- transfers between funds
- categories and funds, including where fees go

Payouts and registration fees stay open: paying people back and recording a
late payment don't change what was submitted.

The Finances page shows since when the finances are locked. Directors and
treasurers can **unlock** them there or in the settings, for example to correct
a mistake, and lock them again afterwards. Each lock and unlock is recorded in
the [audit log](./audit-log), and so is every change made in between.

## Who can do what

| Role                   | Finances                                                                 |
| ---------------------- | ------------------------------------------------------------------------ |
| Director, treasurer    | Everything, including locking and unlocking the finances                 |
| Coordinator, counselor | Record their own expenses, see their own balance, sign their own payouts |
| Viewer                 | Nothing                                                                  |

## Good to know

- **Deleting the event deletes its finances.** Export first.
- **Fees go into a fund**: money taken at check-in by a team member doesn't
  count towards their balance.
- **An unsaved expense survives a reload**: the form keeps it until you save or
  discard it.
