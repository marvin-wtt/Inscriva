export default {
  email: {
    granted: {
      event: {
        subject: 'An administrator opened {{ name }}',
        preview: 'Temporary administrator access to {{ name }}',
        text: {
          title: 'An administrator opened {{ name }}',
          information:
            'An administrator has temporary access to everything in this event, registrations included. ' +
            'It ends automatically after {{ minutes }} minutes. Any changes they make appear in the audit log.',
          reasonLabel: 'Reason given',
          button: 'Open audit log',
        },
        footer: {
          cause: '$t(email:footer.cause) you direct this event.',
        },
      },
      newsletter: {
        subject: 'An administrator opened {{ name }}',
        preview: 'Temporary administrator access to {{ name }}',
        text: {
          title: 'An administrator opened {{ name }}',
          information:
            'An administrator has temporary access to everything in this newsletter, subscribers included. ' +
            'It ends automatically after {{ minutes }} minutes.',
          reasonLabel: 'Reason given',
          button: 'Open newsletter',
        },
        footer: {
          cause: '$t(email:footer.cause) you own this newsletter.',
        },
      },
      organization: {
        subject: 'An administrator opened {{ name }}',
        preview: 'Temporary administrator access to {{ name }}',
        text: {
          title: 'An administrator opened {{ name }}',
          information:
            'An administrator has temporary access to everything in this organization. ' +
            'It ends automatically after {{ minutes }} minutes.',
          reasonLabel: 'Reason given',
          button: 'Open organization',
        },
        footer: {
          cause: '$t(email:footer.cause) you administer this organization.',
        },
      },
    },
  },
};
