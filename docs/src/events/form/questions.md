# Built-in questions

Besides the usual SurveyJS question types, the editor's toolbox has a
_Registration_ category with five questions made for registration forms. They
come with their data tag set and with behaviour a plain question would need
conditions and validators for.

## Address

Street and number, zip code, city and country in one question, tagged
_Address_. Its country field follows the [country rules](#country) below, set
on the address question itself.

If your form asks for the parts of an address as separate questions instead,
tag them _Street & number_, _Zip code_, _City_ and _Country_. A single tagged
question wins over the matching part of an address question.

## Country

A list of all countries, with the event's countries at the top, in the
registrant's language.

### Country and group are different things

Registrants choose their [group](../../concepts/languages#countries-are-also-groups)
**before** the form. A country question records something else: where someone
lives, or their nationality. How the two relate is set per question with
_Match with group_ (_Registration_ tab):

| Match with group                       | The question shows                       | Can the answer differ from the group?                 |
| -------------------------------------- | ---------------------------------------- | ----------------------------------------------------- |
| **Strict – group's country** (default) | the group's country, read-only           | No                                                    |
| **Warn when different**                | the group's country, prefilled, editable | Yes, with a notice that this doesn't change the group |
| **Free**                               | nothing prefilled                        | Yes                                                   |

Strict suits events that only accept people living in their group's country.
Choose _Warn when different_ for an address when people living abroad are
welcome, and _Free_ for questions unrelated to the group, such as an emergency
contact's address or a nationality.

## Date of birth

A date question, tagged _Date of birth_, that checks the event's age range:
registrants must have reached the **minimum age by the first day** of the event
and must not be older than the **maximum age on its last day**. The error
message names the limit. The range comes from the event's details
(_Settings → Edit_), so changing it there changes the check.

## Language skills

How well someone speaks each of a list of languages, on five levels: _None_,
_Basic_, _Good_, _Fluent_ and _Native_. The answers show in the registration
details and on the dashboard. The dashboard card warns when no staff member
speaks one of the groups' languages. _Explore_ shows the levels, how many
speak each language well, and who speaks what in each group, for participants
or, under _Staff_, for every other [role](#role). Select the bridge speakers,
those speaking two group languages well, to list them; leave out a language
there, such as English at a French-German event, to see who speaks the others.

The languages are those of the event's groups, filled in when the question is
added; the camp preset includes it when the groups speak more than one
language. Change them under _Languages_ (_Registration_ tab): add English as a
common language, or the other languages of a country that has several. A
group added later doesn't change the question: the [form
check](./data-tags#form-check) lists the group languages it doesn't ask.

Nothing is assumed from someone's group or country: only the answers count.

## Role

Who is registering: a **participant** or a **counselor** (staff). Only
participants take up the event's places; staff never go on the waiting list.
The room planner keeps roles apart, and the presets let staff register
without paying.

You can add roles of your own, such as _Cook_ or _Driver_, in the question's
role choices, and rename the existing two. Every role other than
_Participant_ counts as staff.

::: tip Staff registering through the same form
The presets ask for the role at the start and show different questions for
staff. If your staff don't register through Inscriva, remove the role question:
without one, everyone is a participant.
:::
