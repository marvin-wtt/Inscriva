# Files in forms

Forms often refer to documents: terms and conditions, a packing list, a
parental consent form to print and sign. Upload them once to the event and link
them from the form, and each registrant gets the version for their group and
language.

## Uploading a file for the form

_Event → Settings → Files → Upload file._ Besides the file itself, set:

| Field          | Meaning                                                                                         |
| -------------- | ----------------------------------------------------------------------------------------------- |
| **Identifier** | The name the form uses to refer to it, such as `terms`. Lowercase letters, numbers, `-` and `_` |
| **Group**      | Which group it's for. _Default (all groups)_ applies to every group without a file of its own   |
| **Language**   | Which language it's in. _Default (all languages)_ applies to every language without its own     |
| **Access**     | **Public** (anyone with the link) or **Private** (only the event's team)                        |

Upload several files with the same identifier for different groups or
languages: a French and a German version of the terms, or separate terms for
the Polish group.

::: warning Files for the form must be public
Registrants aren't signed in, so they can only open public files. A private
file linked from the form doesn't open for them; the Files page marks it.
:::

## Linking it from the form

Write `{_file.<identifier>}` where the link belongs, for example in a consent
question's title or an HTML block:

```html
I accept the
<a
  href="{_file.terms}"
  target="_blank"
  >terms and conditions</a
>.
```

The link points to the best match for the registrant. Inscriva looks at the
files of **their group** first: the one in their language, else the one for
all languages. Only if the group has neither does it use the files for **all
groups**, the same way. It never links another group's file: its terms aren't
this group's.

## Good to know

- **Replacing a file keeps its links.** Uploading a file with the same
  identifier, group and language replaces the old one; the form needs no
  change.
- **Nothing records which version someone accepted.** If you replace the terms
  after people have registered, the registrations don't show which version they
  agreed to. Keep old versions yourself if that matters.
- **Changing the group resets the form**, so a registrant always accepts the
  documents of the group they finally register in.
- **Images added in the editor** (a header image, a picture in a question) are
  stored as files of the event automatically.
