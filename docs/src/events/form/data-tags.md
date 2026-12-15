# Data tags

A form can ask anything, in any wording and any language. So Inscriva doesn't
guess from a question's name or title what an answer means: you tell it, with
the question's **Data Tag**. Questions without one are still saved and shown,
but Inscriva can't use them for anything beyond that.

Set it in Standard or Expert mode: select the question, open the
_Registration_ tab of its settings, choose the _Data Tag_. The presets tag
their questions already.

## What each tag does

| Data Tag                                                 | Fits                                                                                                | Without it                                                                   |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **First name**                                           | a text question                                                                                     | Lists, rooms, the duty roster and finances show registrations without a name |
| **Last name**                                            | a text question                                                                                     | Registrations with the same first name are hard to tell apart                |
| **Email (contact)**                                      | a text question of type _email_                                                                     | **No confirmation or any other email reaches the registrant**                |
| **Phone number (contact)**                               | a text question of type _tel_ or _text_                                                             | No phone number in the registration details and emails                       |
| **Address**                                              | the built-in [address question](./questions#address)                                                | No address in the registration details and emails                            |
| **Street & number**, **Zip code**, **City**, **Country** | single questions, for forms that build their own address                                            | The same, for the missing part                                               |
| **Date of birth**                                        | the built-in [date of birth question](./questions#date-of-birth), or a text question of type _date_ | No ages in the room planner and the statistics                               |
| **Gender**                                               | a dropdown or radio group                                                                           | No gender in the room planner and the statistics                             |
| **Role**                                                 | the built-in [role question](./questions#role), or a dropdown                                       | Everyone counts as a participant                                             |
| **Language skills**                                      | the built-in [language skills question](./questions#language-skills)                                | No languages in the registration details and on the dashboard                |
| **Affects the price**                                    | choice questions, yes/no, expressions                                                               | See [Prices](./prices)                                                       |

The editor only offers the tags that fit the selected question. An
_Expression_ question can compute any value, so it is offered every tag.

## Several questions with the same tag

- **Email and phone: all of them count.** If the form asks for the
  participant's and a parent's email address and both are tagged _Email_,
  every email goes to both.
- **Every other tag: the first answer counts.** A form for siblings can tag the
  first name in several places, but only the first answered question fills the
  registration's name.

## Form check

The _Form check_ button in the editor's toolbar lists what the tags leave
open, with a fix for each:

- **Not collected**: no question is tagged first name, last name or email.
- **Questions to check**: tagged questions that may still leave the data
  empty, for example because they're optional, hidden, shown only under a
  condition, or in a dynamic panel that can stay empty. An optional question is
  fine if another question covers the same people.
- **Not asked for**: other data no question collects, such as date of birth or
  gender, and what you miss without it.
- **Group languages not asked**: languages of the event's groups the language
  skills question leaves out, for example after a group was added. Language
  skills only count as not asked for when the groups speak several languages.

The form check gives advice; it never stops you from saving or registrations
from coming in.

## Good to know

- **The tag counts, not the name.** Renaming a question (its _name_) or
  rewording it changes nothing about how its answer is used.
- **Tags apply to existing registrations too.** Every time the form is saved,
  each registration's name, email address and so on are read again from its
  answers. Tagging a question later fills them in for everyone who already
  answered it; removing a tag empties them.
- **Tags are locked once registrations exist**, unless you open the editor with
  full access. See [Changing a form that has registrations](./changing).
- **The country tag is not the group.** A participant's group is chosen before
  the form; a country question records where they live. See
  [Country](./questions#country).
- **The old _Name_ tag** of earlier forms fills nothing anymore. Tag a first
  name and a last name question instead; the form check points it out.
