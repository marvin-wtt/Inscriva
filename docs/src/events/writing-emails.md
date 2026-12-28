# Writing emails

Automated emails and the messages you send from _Messages_ share one editor.
Besides formatting (bold, colors, lists), it has three tools in its toolbar
that make one text work for many people: **variables**, **conditions** and
**buttons**.

## Variables

_Add variable_ inserts a placeholder that's replaced with each recipient's own
value when the email is sent, such as their first name or the event's start
date. Search the list or browse it by category:

| Category              | Variables                                                                                                                          |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **Participant**       | First name, Last name, Email, Phone number, Date of birth, Role                                                                    |
| **Address**           | Street, Postal code, City, Country                                                                                                 |
| **Registration form** | The answer to any question of the form                                                                                             |
| **Internal fields**   | What your team noted in an [internal field](./internal-fields), except files                                                       |
| **Payment**           | Price, Transfer reference; in _Payment received_ also Amount received, Paid on, Still open                                         |
| **Registration**      | Group, Registered on; in _Registration updated_ also Changes                                                                       |
| **Event**             | Name, Organizer, Contact email, Start time, End time, Location, Countries, Minimum and Maximum age, Maximum number of participants |

Values are written for the reader: dates formatted, countries and choices
named, in the language of the registrant's group.

### Fallbacks

Click a variable in the text to give it a **fallback**: text shown when the
registration has no value there, such as "there" in "Hello {first name}".
Without one, nothing is shown.

## Conditions

_Condition_ wraps text that's only sent when a variable meets a test:

| Test                               | For                                                              |
| ---------------------------------- | ---------------------------------------------------------------- |
| _has a value_ / _is empty_         | Any variable                                                     |
| _is_ / _is not_                    | Choices, such as a role, the group or a form answer with options |
| _is greater than_ / _is less than_ | Numbers, such as the price or what's still open                  |

Add an **Otherwise** part for the text sent when the test fails. Examples:

- _If_ **Role** _is_ Counselor: the staff meeting's date; _Otherwise_: the
  packing list.
- _If_ **Still open** _is greater than_ 0: "Please transfer the remaining
  amount …".
- _If_ **Group** _is_ France: the French partner's contact details.

The condition's menu removes it (_Remove condition, keep text_) or deletes it
with its text.

## Buttons

_Add button_ inserts a link styled as a button, which stands out more than a
link in the text, such as "Download the packing list". It points to a web
address (`https://`), an email address (`mailto:`) or a phone number
(`tel:`).

## Attachments

Add files to send with the email, such as a packing list or a travel
information sheet. For messages, the total is limited to 20 MB.

## Good to know

- **Sensitive answers and internal fields aren't offered as variables** and
  never appear in an email, so a form answer about health can't end up in someone's inbox.
- **Only first values**: _Email_ and _Phone number_ show the first address or
  number of the registration, even though the email goes to all its
  addresses.
- **Broken variables and conditions are underlined**: they refer to a question
  or choice the form no longer has. Point at one to see what is wrong.
- **Check the preview.** Before sending a message, the preview shows it as
  received by each recipient, and warns about a broken placeholder.
