export default {
  email: {
    reason: '$t(email:footer.cause) you registered for this event.',
    privacyLink: 'Privacy information for this event',
    changes: {
      cleared: 'removed',
      file: 'file updated',
      sensitive: 'changed',
    },
    payment: {
      payPage: 'Open payment page',
      bankTransfer: 'Bank transfer',
      holder: 'Account holder',
      iban: 'IBAN',
      bic: 'BIC',
      amount: 'Amount',
      reference: 'Reference',
      cash: 'Cash payment of {{amount}} at the event, reference {{reference}}.',
    },
    managerNotification: {
      accepted: {
        subject: 'New registration | {{ event.name }}',
        preview: 'New registration for {{ event.name }}',
        text: {
          title: 'New registration',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} just registered for {{ event.name }} and has been accepted.',
          button: 'View registration',
        },
        footer: {
          cause:
            '$t(email:footer.cause) you are a contact email of this event.',
        },
      },
      waitlisted: {
        subject: 'New registration on the waiting list | {{ event.name }}',
        preview: 'New registration on the waiting list for {{ event.name }}',
        text: {
          title: 'New registration on the waiting list',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} just registered for {{ event.name }}. No places are left, so the registration is on the waiting list.',
          button: 'View registration',
        },
        footer: {
          cause:
            '$t(email:footer.cause) you are a contact email of this event.',
        },
      },
      pending: {
        subject: 'Action required: new registration | {{ event.name }}',
        preview:
          'A new registration for {{ event.name }} is waiting for your review',
        text: {
          title: 'Your review is needed',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} just registered for {{ event.name }}. The registration stays pending until you accept it or put it on the waiting list.',
          button: 'Review registration',
        },
        footer: {
          cause:
            '$t(email:footer.cause) you are a contact email of this event.',
        },
      },
      review: {
        subject: 'Check before accepting: new registration | {{ event.name }}',
        preview:
          'A new registration for {{ event.name }} needs a careful review',
        text: {
          title: 'Check this registration before accepting it',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} just registered for {{ event.name }}, but their browser showed a different wording of the questions kept as proof than the one stored. The registration stays pending. Compare both versions and clarify with the registrant before you accept it.',
          button: 'Review registration',
        },
        footer: {
          cause:
            '$t(email:footer.cause) you are a contact email of this event.',
        },
      },
    },
    messageBounced: {
      subject: 'Message undelivered | {{ event.name }}',
      preview:
        'A message to {{ recipient }} could not be delivered for {{ event.name }}',
      text: {
        title: 'Your message wasn’t delivered',
        information:
          '“{{ messageSubject }}” to {{ recipient }} for {{ event.name }} couldn’t be delivered. It’s worth checking the email address of this registration.',
        button: 'View registrations',
      },
      footer: {
        cause: '$t(email:footer.cause) you are a contact email of this event.',
      },
    },
  },
  export: {
    readme: {
      title: 'Your data for {{eventName}}',
      intro:
        'This archive holds everything stored about the registration of {{name}} for {{eventName}}, as of {{exportedAt}}.',
      json: 'all data in a machine-readable format',
      csv: 'your form answers, one per line',
      files: 'the files uploaded with the registration',
      proof:
        'the documents linked from the questions kept as proof, as they were shown',
      emails: 'the emails sent to you about it',
      contact: 'Questions about your data go to the organizer of the event.',
    },
    column: {
      question: 'Question',
      answer: 'Answer',
    },
  },
};
