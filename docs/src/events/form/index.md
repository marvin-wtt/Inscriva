# The form editor

Every event has one registration form: _Event → Settings → Registration Form_.
It is built with [SurveyJS Creator](https://surveyjs.io/survey-creator), a
general-purpose form builder, and Inscriva adds what a registration needs on
top of it. Most of those additions aren't visible at first glance, so this
section explains them:

- [Editor controls](./controls): every setting, button and note Inscriva adds,
  where to find it and what it does.
- [Data tags](./data-tags): how Inscriva knows which answer is the name, the
  email address or the date of birth.
- [Built-in questions](./questions): address, country, date of birth and role.
- [Variables & functions](./variables): event details and calculations inside
  the form.
- [Prices](./prices): answers that change what a registration costs.
- [Privacy in the form](./privacy): sensitive data and consent questions.
- [Multilingual forms](./languages) and [Files in forms](./files).
- [Changing a form that has registrations](./changing).

::: tip The editor itself
For the editor's own interface (adding and arranging questions, the property
grid, the Logic, Translation and Theme tabs), see SurveyJS's
[end-user guide to the Survey Creator](https://surveyjs.io/survey-creator/documentation/end-user-guide/user-interface).
These pages cover only what Inscriva adds.
:::

A new event starts with the form of its preset (camp, seminar or general
event) or of the event it was copied from. Adapt it rather than starting from
scratch: the presets already tag their questions and ask for consent where
needed.

::: warning Changes are live immediately
The editor saves every change automatically, and the registration form uses the
saved version straight away. If registration is open, people see your changes
while you make them. Make larger changes before opening registration, or
check them in the _Preview_ tab as you go.
:::

## Editor modes

The mode, chosen in the editor's toolbar, decides how much of SurveyJS you see.
It changes nothing about the form itself; switch whenever you need to.

| Mode         | For                           | What you get                                                                                                                  |
| ------------ | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **Simple**   | Adjusting texts and questions | The common question types and their basic settings. No conditions, no data tags                                               |
| **Standard** | Most form building            | All question types, the _Registration_ settings tab (data tags, prices, privacy), the _Logic_, _Translation_ and _Theme_ tabs |
| **Expert**   | People who know SurveyJS      | Everything SurveyJS offers, including the _JSON Editor_ tab and options that can end the form early                           |

::: tip Questions with a badge in Simple mode
Simple mode hides conditions ("show this question only if …"). A question or
page that has one shows a badge instead, so it doesn't seem to appear or
disappear for no reason. Edit the condition in Standard mode.
:::

The _Registration_ tab of a question's settings, where its
[data tag](./data-tags), [price](./prices) and [privacy](./privacy) settings
live, exists only in Standard and Expert mode.

## Previewing

The _Preview_ tab shows the form as registrants will see it. For an event with
several groups, choose the group to preview in the toolbar (_Preview as
group_): texts, files and prices can differ per group.

## Look and feel

The _Theme_ tab (Standard and Expert mode) sets the form's colors, fonts and
header. **Light and dark mode have separate themes**: the form follows the
registrant's device setting. Without a dark theme of its own, the form uses the
light one in dark mode too.

Images added in the editor, such as a header image or a picture in the form,
are stored as files of the event.

## The submit button

By default, the submit button says whether registering costs money, which some
countries require for paid registrations. If you set your own text for it
(the form's _Complete button text_), make sure it still does when the event
isn't free.

## Good to know

- **Some SurveyJS settings are hidden** in every mode because they have no
  place on a registration form, such as quiz timers, correct answers, saving
  partial answers and cookies.
- **Question names starting with an underscore, containing a dot, or named
  `event`** are reserved for Inscriva and refused.
- **Forms filled in by the team skip validation.** When a team member adds or
  edits a registration, required fields and the age range aren't enforced, so
  they can record what someone told them by phone.
