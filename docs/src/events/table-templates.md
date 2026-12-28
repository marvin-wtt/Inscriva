# Table templates

A table template is a saved view of the registrations: which columns, which
rows, in which order, and how it prints. One event usually has several, such
as an overview, a contact list, a list of allergies for the kitchen and a
check-in list, and the team switches between them on the
[Participants](./participants) page.

Templates belong to the event and are shared by its team. Directors and
coordinators edit them; everyone else on the team uses them. A new event gets
its preset's templates, or copies those of the event it was copied from.

To edit them: _Participants_ → _Edit templates_. The list there sets their
order in the picker; open one to change it, or add a new one.

## Template settings

| Setting                          | What it does                                                                                                                                  |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Title**                        | Its name in the picker, per language                                                                                                          |
| **Number columns**               | Adds a running number to each row, handy on printed lists                                                                                     |
| **Show actions**                 | Adds the menu with each registration's actions                                                                                                |
| **Sort by column**               | The column the table is sorted by when the template opens                                                                                     |
| **Status**                       | Shows only registrations with these statuses, such as only _Accepted_ for a check-in list                                                     |
| **Hide registrations with role** | Leaves out participants or counselors, such as staff on a kitchen list                                                                        |
| **Filter row by**                | An expression a registration must meet to be shown (see [Expressions](#expressions))                                                          |
| **For phases**                   | The [phases](./lifecycle#the-phases) it's meant for. Outside them it moves to the end of the picker and never opens first. Empty means always |
| **Print orientation**            | Portrait, landscape, or automatic                                                                                                             |

## Columns

Each column shows one value of a registration. Its **source** says where the
value comes from:

| Source                | Holds                                                                                 | Example fields                                                           |
| --------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| **Registration Form** | An answer, by the question's name                                                     | `allergies`, `t_shirt_size`                                              |
| **Extracted Data**    | What Inscriva read from the [data tags](./form/data-tags)                             | First name, Last name, Email, Date of Birth, Address, City, Role, Gender |
| **Registration Info** | The registration itself                                                               | Status, Group, Room, Creation date                                       |
| **Internal fields**   | An [internal field](./internal-fields), which the team fills in directly in the table | Arrived, Paid in cash                                                    |

Prefer **Extracted Data** for names, emails and addresses: it keeps working when
the form changes, while a _Registration Form_ column depends on the question's
name.

Further settings of a column:

| Setting                   | What it does                                                               |
| ------------------------- | -------------------------------------------------------------------------- |
| **Technical name**        | A unique identifier for the column, such as `first_name`                   |
| **Heading**               | The text above the column, per language                                    |
| **Render As**             | How the value is displayed (see below)                                     |
| **Multiple values**       | Splits a list, such as several children in one registration, into sub-rows |
| **Align**                 | Left, center or right                                                      |
| **Sortable**              | Whether the column can be sorted                                           |
| **Vertical Header**       | Turns the heading sideways, for narrow columns on printouts                |
| **Shrink column size**    | Makes the column as narrow as its content                                  |
| **Show if** / **Hide if** | An expression deciding per cell whether to show its value                  |

### Display types (_Render As_)

| Type                        | Shows                                                                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **Default**                 | The value as it is                                                                                                              |
| **Text**                    | Text, optionally cut to a maximum length                                                                                        |
| **Name**                    | A name                                                                                                                          |
| **Email**, **Phone Number** | A clickable address or number                                                                                                   |
| **Address**                 | A formatted address                                                                                                             |
| **Date**, **Time Ago**      | A date, or how long ago it was ("3 days ago")                                                                                   |
| **Age**                     | The age at the start of the event, from a date of birth; a cake marks birthdays during the event (_Highlight birthdays_)        |
| **Gender**                  | An icon for the gender                                                                                                          |
| **Status**                  | The registration status as a colored badge                                                                                      |
| **Country Flag**            | A flag for a country code                                                                                                       |
| **Icon Mapping**            | An icon and color per value, such as a green check for "yes": set _Value mappings_ and a _Default_; an empty icon shows nothing |
| **Translated Value**        | The text in the reader's language, for multilingual values                                                                      |
| **Form Select**             | The text of the chosen option, instead of its stored value                                                                      |
| **Hidden Text**             | A button that reveals the text, for long answers                                                                                |
| **Language Skills**         | Each language from the [language skills question](./form/questions#language-skills) with its level as dots, _None_ to _Native_  |
| **File**                    | A button to open an uploaded file                                                                                               |

## Expressions

_Filter row by_, _Show if_ and _Hide if_ take expressions in the same syntax as
the form's conditions, written against the registration:

| Write                  | For                                            |
| ---------------------- | ---------------------------------------------- |
| `{data.<question>}`    | An answer, by the question's name              |
| `{status}`             | `PENDING`, `WAITLISTED` or `ACCEPTED`          |
| `{group}`              | The group's country code                       |
| `{customData.<field>}` | An internal field, by its name for expressions |

The name of an internal field is under _Event → Settings →
Internal fields_ → _Edit_ → _Advanced options_, ready to copy.

Examples:

- Only registrations that didn't allow swimming:
  `{data.permission_swim} == false`
- Only the newsletter sign-ups: `{data.newsletter} == true`
- Only those whose internal checkbox _Arrived_ isn't ticked:
  `!{customData.arrived}`. A checkbox nobody has ticked is empty, so
  `== false` doesn't find it.
- Only the French group: `{group} == 'fr'`

## Broken references

When the form changes, a template can point at a question that no longer
exists, or an icon mapping at a value no choice stores anymore. The
_Participants_ page and the template list then say how many templates or
references are broken, and the column shows a warning with how many
registrations still hold the old value.

Expressions aren't checked: a filter on a renamed question simply matches
nothing. Check your templates after renaming questions.

## Good to know

- **_All form answers_ can't be edited.** It's generated from the form and
  always shows every answer as submitted. It's off until _Show all form
  answers_, in the ⋮ menu of _Edit templates_, turns it on for the team.
- **The ⓘ in _Edit templates_ lists the questions no template shows.** Their
  answers are then only in each registration's form data. Signatures, consents and
  confirmations that must be ticked aren't listed.
- **Templates also show in a registration's details**, one chip each. Keep
  the columns of one repeated question next to each other, such as a contact's
  name and phone, and the details show them entry by entry.
- **Phases only change the order.** A template for another phase is still
  available, at the end of the picker.
- **A template's filters apply when printing and exporting too.** Printing
  asks which groups to include; the CSV export also keeps the search and group
  filter set on screen.
