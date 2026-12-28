export default {
  title: 'Internal fields',
  subtitle:
    'Notes your team keeps about each participant. Participants never see them.',
  learnMore: 'Learn more',
  examples: 'For example: Arrived, Paid in cash, Bus seat',
  new: 'New field',
  more: 'More actions',
  sensitive: 'Sensitive',
  yes: 'Yes',
  archived: 'Archived',
  showArchived: 'Archived ({count})',
  type: {
    CHECKBOX: 'Checkbox',
    TEXT: 'Text',
    CHOICE: 'Choice',
    NUMBER: 'Number',
    DATE: 'Date',
    FILE: 'File',
  },
  typeHint: {
    CHECKBOX: 'Yes or no',
    TEXT: 'A note',
    CHOICE: 'One of several options',
    NUMBER: 'An amount or a seat',
    DATE: 'A day',
    FILE: 'A scan or a document',
  },
  action: {
    edit: 'Edit',
    archive: 'Archive',
    restore: 'Restore',
    delete: 'Delete',
    deleteForGood: 'Delete for good',
    cancel: 'Cancel',
    save: 'Save',
    add: 'Add field',
    done: 'Done',
    clear: 'Clear',
    privacy: 'Privacy settings',
  },
  review: {
    hint: 'Check the internal fields for sensitive information',
    text: 'Do any of these hold health details or other sensitive information? Edit them and tick "Contains sensitive information".',
    done: 'Checked',
  },
  form: {
    newTitle: 'New internal field',
    editTitle: 'Edit internal field',
    name: 'Name',
    nameRequired: 'Give the field a name',
    type: 'What do you want to enter?',
    typeLocked:
      "Can't be changed anymore, because something is entered already.",
    options: 'Options',
    option: 'Option {number}',
    optionRequired: 'Enter a text or remove the option',
    optionUsed: 'In use, so it can only be renamed',
    addOption: 'Add option',
    removeOption: 'Remove option',
    sensitive: 'Contains sensitive information',
    sensitiveHint: 'Health, allergies, disability or religion',
    category: 'What kind?',
    categoryRequired: 'Choose what it is about',
    consequence:
      'Never included in emails. Deleted together with other sensitive data.',
    textHint: "Don't note health details here unless you tick this.",
    undeclared:
      "The privacy notice doesn't mention this yet. Add it before your team uses the field.",
    undeclaredExisting:
      "People who have already registered don't see the change, so tell them separately, for example by message.",
    advanced: 'Advanced options',
    key: 'Name in expressions and emails',
    copy: 'Copy',
    copied: 'Copied',
  },
  untag: {
    title: 'No longer sensitive?',
    message:
      "What is already entered loses its protection: it can appear in emails and isn't deleted with the sensitive data.",
    ok: 'Remove the protection',
  },
  archive: {
    title: 'Archive "{name}"?',
    lists:
      'It disappears from one list: {lists}. | It disappears from {count} lists: {lists}.',
    kept: 'What your team entered for one participant is kept. | What your team entered for {count} participants is kept.',
  },
  remove: {
    title: 'Delete "{name}"?',
    lists:
      'One list loses the column: {lists}. | {count} lists lose the column: {lists}.',
    values:
      'What your team entered for one participant is deleted. | What your team entered for {count} participants is deleted.',
    undo: "This can't be undone.",
  },
};
