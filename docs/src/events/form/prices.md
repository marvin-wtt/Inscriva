# Prices

What a registration costs is the **event's price for the registrant's group**,
plus or minus what their answers add. The form shows the total before
submitting, and Inscriva stores the amount with each registration.

## Answers that change the price

Only questions tagged **Affects the price** count (_Registration_ tab →
_Data Tag_). Once a question has the tag, its price settings appear:

| Question type                                                   | What it adds                        |
| --------------------------------------------------------------- | ----------------------------------- |
| Yes/No (boolean)                                                | Its _Price_, when answered yes      |
| Radio group, dropdown, checkboxes, tag box                      | The _Price_ of each selected choice |
| Expression                                                      | Its calculated value                |
| Calculated value (form settings, _Logic_ → _Calculated values_) | Its value                           |

A negative price is a discount. The total never drops below zero.

Examples:

- A yes/no question "Airport transfer?" with a price of `25`.
- A dropdown "Room" with choices _Shared_ (`0`) and _Single_ (`80`).
- An expression `daysBetween({arrival}, {event.startAt}) * 20` for nights
  before the event.
- A sibling discount: a yes/no question with a price of `-30`.

::: warning A typed answer never sets a price
Tagging a text or number field adds nothing, or registrants could type their
own price. To charge for a typed amount, use an expression over it, and limit
the field with a minimum and maximum.
:::

## When answers count

- **Questions and choices count only while visible.** A hidden question adds
  nothing, even if it was answered before being hidden.
- **Calculated values always count.** They're never shown, so they suit rules
  that apply in the background, such as "staff pay nothing".

The presets use a calculated value for exactly that: every role other than
participant gets the event's price as a discount, so the team registers for
free. Events created before this rule, or forms built from scratch, quote the
team the full price unless you add it.

## The total in the form

_Total amount_ (form settings, _Navigation_; also in Simple mode) decides
whether the form shows the total on its last page, above the submit button:

| Total amount                | Shows the total                                                |
| --------------------------- | -------------------------------------------------------------- |
| **When not zero** (default) | Only if the registration costs something                       |
| **Always**                  | Also `0.00` for a free registration                            |
| **Never**                   | Never; for a paid event, state the price elsewhere in the form |

## Good to know

- **A registration's price never changes afterwards.** It is fixed when the
  registration is submitted. Changing the event's price, the form or someone's
  answers later doesn't change what existing registrations owe.
- **The price is checked when submitting.** If the form or the price changed
  while someone had the form open, they're asked to reload and fill it in
  again. Nobody is charged an amount they weren't shown. See
  [Changing a form that has registrations](./changing).
- **A price of zero isn't "free".** The event's base price can be zero while
  the form charges for options. The event list only shows a price when every
  group has one above zero.
- **A price left on an untagged question charges nothing.** Removing the tag
  reliably removes the price.
