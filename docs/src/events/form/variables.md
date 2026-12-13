# Variables & functions

The form can show the event's details and calculate with them, so texts stay
right when the event changes. Write a variable in curly braces in any text,
such as a title, a description or an HTML block:

```txt
Registration for {event.name}, {event.startAtDate} to {event.endAtDate}
```

Variables also work in conditions and expressions (_Logic_ tab, or a
question's _visible if_ and similar settings), for example
`{event.waitingList} = true`.

## Event variables

| Variable                                     | Value                                                       |
| -------------------------------------------- | ----------------------------------------------------------- |
| `{event.name}`                               | The event's name, in the form's language                    |
| `{event.location}`                           | The location, in the form's language                        |
| `{event.startAtDate}`, `{event.startAtTime}` | First day and start time, formatted for the form's language |
| `{event.endAtDate}`, `{event.endAtTime}`     | Last day and end time                                       |
| `{event.startAt}`, `{event.endAt}`           | Start and end as date and time, for calculations            |
| `{event.minAge}`, `{event.maxAge}`           | The age range                                               |
| `{event.price}`                              | The price as a number, for calculations                     |
| `{event.priceWithCurrency}`                  | The price with its currency, for texts (`€150.00`)          |
| `{event.currency}`                           | The currency code (`EUR`)                                   |
| `{event.countries}`                          | The event's countries                                       |
| `{event.logo}`                               | The event's logo                                            |

## Group variables

These have one value per [group](../../concepts/languages#countries-are-also-groups)
and resolve to the registrant's group:

| Variable                                      | Value                                                                |
| --------------------------------------------- | -------------------------------------------------------------------- |
| `{event.group}`                               | The group's country code (`de`, `fr` …)                              |
| `{event.organizer}`                           | The group's organizer                                                |
| `{event.contactEmail}`                        | The group's contact email                                            |
| `{event.maxParticipants}`                     | The group's number of places                                         |
| `{event.waitingList}`                         | Whether the group is full, so registering now means the waiting list |
| `{event.price}` and the other price variables | The group's price                                                    |

A typical use: show a note that the registration goes onto the waiting list
when `{event.waitingList} = true`. The number of free places isn't available:
it would change with every registration and interrupt everyone filling in the
form.

## Files

`{_file.<identifier>}` links to one of the event's files, such as terms and
conditions, matched to the registrant's group and language. See
[Files in forms](./files).

## Functions

Besides SurveyJS's
[built-in functions](https://surveyjs.io/form-library/documentation/design-survey/conditional-logic#built-in-functions),
expressions can use:

| Function                                    | Returns                                                                                                                              |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `isMinor({date_of_birth}, {event.startAt})` | Whether someone born on the first date is under 18 on the second                                                                     |
| `isAdult({date_of_birth}, {event.startAt})` | The opposite                                                                                                                         |
| `daysBetween(start, end)`                   | The number of nights from `start` to `end`; add `true` as a third argument to count days instead (Monday → Friday: 4 nights, 5 days) |
| `subtractYears(date, years)`                | The date the given number of years earlier                                                                                           |
| `htmlDate(date)`                            | A date as `YYYY-MM-DD`, for comparing dates                                                                                          |
| `translate(value, locale)`                  | The text for a language from a multilingual value; `t` for short                                                                     |
| `joinStrings(list, locale)`                 | A list as text, joined with commas and "and" in English, German (`de`) or French (`fr`); English without a locale                    |
| `objectValues(object)`                      | The values of a composite answer as a list                                                                                           |

Examples:

- Ask for a guardian's consent only for minors: _visible if_
  `isMinor({date_of_birth}, {event.startAt})`.
- Price per night for an optional early arrival:
  `daysBetween({arrival}, {event.startAt}) * 20`, in an expression tagged
  _Affects the price_ (see [Prices](./prices)).

## Good to know

- **Variables can't be overwritten.** A question can't be named `event` or
  start with an underscore, so its answers never clash with a variable.
- **Dates ignore time zones.** Date functions use only the calendar date, so
  `{event.startAt}` counts as the event's first day wherever the registrant is.
