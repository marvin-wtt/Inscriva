# Changing a form that has registrations

Every registration stores its answers under the **names** of the questions they
answer, and Inscriva reads them through their **data tags** and **privacy
categories**. Change one of those after people have registered, and their
answers can no longer be found, or are read as something else.

So once the first registration exists, the editor asks how to open the form:

| Access                | Choose it to                                                                  |
| --------------------- | ----------------------------------------------------------------------------- |
| **Restricted access** | Reword, translate, restyle and reorganize the form safely                     |
| **Full access**       | Add, delete or re-tag questions, knowing what that means for existing answers |

## What restricted access allows

You can:

- change titles, descriptions, choices' texts, placeholders and translations;
- change conditions, validation and the theme;
- move questions and pages around, and add new panels.

You can't:

- add, copy or delete questions;
- change a question's name, type or data tag;
- remove columns from a table question;
- open the JSON editor.

Restricted access is enough for typos, clarifications and a new language.
Choose it unless you need more.

## Full access: what to watch out for

Full access works like the editor on a new event. These changes affect
registrations that already exist:

| Change                               | What happens to existing registrations                                                                                  |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| **Deleting a question**              | Its answers stay stored but aren't shown in the form anymore                                                            |
| **Renaming a question** (its _name_) | The same: old answers stay under the old name, new ones go under the new name                                           |
| **Changing or removing a data tag**  | Names, emails, roles and so on are read again from the answers, for every registration                                  |
| **Changing a question's type**       | Answers that don't fit the new type may not be shown                                                                    |
| **Untagging a sensitive question**   | Its answers no longer count as sensitive: they can appear in emails, and _Delete sensitive data_ no longer removes them |

The last one asks for confirmation first, with the option to undo.

::: tip Hide instead of delete
A question you no longer need is best **hidden** (set _Visible_ off) rather than
deleted or renamed. It keeps its name, tag and privacy category, so existing
answers stay readable and sensitive answers stay protected, and new
registrants don't see it.
:::

## Good to know

- **Changes apply to registrations already made.** Registrations aren't tied to
  the version of the form they were submitted with: they're always shown
  through the current form.
- **Edits made by the team use the current form** too. An answer to a deleted
  question can't be edited anymore, but isn't lost: it stays with the
  registration until the registration is deleted.
- **Every change interrupts registrations in progress.** The editor saves
  every change straight away. Anyone who has the form open when you save is
  asked to reload and fill it in again when they submit. While registration is
  open, the editor's toolbar shows _Registration is open_ as a reminder. Make
  larger changes before opening registration, or when few people register.
