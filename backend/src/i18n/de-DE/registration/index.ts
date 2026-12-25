export default {
  email: {
    reason:
      '$t(email:footer.cause) du dich für diese Veranstaltung angemeldet hast.',
    privacyLink: 'Datenschutzinformationen zu dieser Veranstaltung',
    changes: {
      cleared: 'entfernt',
      file: 'Datei aktualisiert',
      sensitive: 'geändert',
    },
    payment: {
      payPage: 'Zur Zahlungsseite',
      bankTransfer: 'Überweisung',
      holder: 'Kontoinhaber',
      iban: 'IBAN',
      bic: 'BIC',
      amount: 'Betrag',
      reference: 'Verwendungszweck',
      cash: 'Barzahlung von {{amount}} bei der Veranstaltung, Referenz {{reference}}.',
    },
    managerNotification: {
      accepted: {
        subject: 'Neue Anmeldung | {{ event.name }}',
        preview: 'Neue Anmeldung für {{ event.name }}',
        text: {
          title: 'Neue Anmeldung',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} hat sich gerade für {{ event.name }} angemeldet und wurde angenommen.',
          button: 'Anmeldung anzeigen',
        },
        footer: {
          cause:
            '$t(email:footer.cause) du Kontaktperson für diese Veranstaltung bist.',
        },
      },
      waitlisted: {
        subject: 'Neue Anmeldung auf der Warteliste | {{ event.name }}',
        preview: 'Neue Anmeldung auf der Warteliste für {{ event.name }}',
        text: {
          title: 'Neue Anmeldung auf der Warteliste',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} hat sich gerade für {{ event.name }} angemeldet. Es sind keine Plätze mehr frei, deshalb steht die Anmeldung auf der Warteliste.',
          button: 'Anmeldung anzeigen',
        },
        footer: {
          cause:
            '$t(email:footer.cause) du Kontaktperson für diese Veranstaltung bist.',
        },
      },
      pending: {
        subject: 'Aktion erforderlich: neue Anmeldung | {{ event.name }}',
        preview:
          'Eine neue Anmeldung für {{ event.name }} wartet auf deine Prüfung',
        text: {
          title: 'Deine Prüfung ist nötig',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} hat sich gerade für {{ event.name }} angemeldet. Die Anmeldung bleibt offen, bis du sie annimmst oder auf die Warteliste setzt.',
          button: 'Anmeldung prüfen',
        },
        footer: {
          cause:
            '$t(email:footer.cause) du Kontaktperson für diese Veranstaltung bist.',
        },
      },
      review: {
        subject: 'Vor dem Annehmen prüfen: neue Anmeldung | {{ event.name }}',
        preview:
          'Eine neue Anmeldung für {{ event.name }} muss genau geprüft werden',
        text: {
          title: 'Prüfe diese Anmeldung, bevor du sie annimmst',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} hat sich gerade für {{ event.name }} angemeldet, aber der Browser hat einen anderen Wortlaut der als Nachweis gespeicherten Fragen angezeigt als den gespeicherten. Die Anmeldung bleibt offen. Vergleiche beide Fassungen und kläre sie mit der angemeldeten Person, bevor du sie annimmst.',
          button: 'Anmeldung prüfen',
        },
        footer: {
          cause:
            '$t(email:footer.cause) du Kontaktperson für diese Veranstaltung bist.',
        },
      },
    },
    messageBounced: {
      subject: 'Nachricht nicht zugestellt | {{ event.name }}',
      preview:
        'Eine Nachricht an {{ recipient }} konnte für {{ event.name }} nicht zugestellt werden',
      text: {
        title: 'Deine Nachricht wurde nicht zugestellt',
        information:
          '„{{ messageSubject }}“ an {{ recipient }} für {{ event.name }} konnte nicht zugestellt werden. Prüfe am besten die E-Mail-Adresse dieser Anmeldung.',
        button: 'Anmeldungen anzeigen',
      },
      footer: {
        cause:
          '$t(email:footer.cause) du Kontaktperson für diese Veranstaltung bist.',
      },
    },
  },
  export: {
    readme: {
      title: 'Deine Daten für {{eventName}}',
      intro:
        'Dieses Archiv enthält alles, was zur Anmeldung von {{name}} für {{eventName}} gespeichert ist, mit Stand {{exportedAt}}.',
      json: 'alle Daten in einem maschinenlesbaren Format',
      csv: 'deine Antworten im Formular, eine pro Zeile',
      files: 'die mit der Anmeldung hochgeladenen Dateien',
      proof:
        'die in den als Nachweis gespeicherten Fragen verlinkten Dokumente, wie sie angezeigt wurden',
      emails: 'die E-Mails, die dir dazu geschickt wurden',
      contact: 'Fragen zu deinen Daten richtest du an die Veranstalter.',
    },
    column: {
      question: 'Frage',
      answer: 'Antwort',
    },
  },
};
