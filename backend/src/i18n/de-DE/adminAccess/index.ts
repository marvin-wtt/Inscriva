export default {
  email: {
    granted: {
      event: {
        subject: 'Ein Administrator hat {{ name }} geöffnet',
        preview: 'Vorübergehender Administratorzugriff auf {{ name }}',
        text: {
          title: 'Ein Administrator hat {{ name }} geöffnet',
          information:
            'Ein Administrator hat vorübergehend Zugriff auf alles in dieser Veranstaltung, auch auf die Anmeldungen. ' +
            'Der Zugriff endet automatisch nach {{ minutes }} Minuten. Änderungen erscheinen im Aktivitätsprotokoll.',
          reasonLabel: 'Angegebener Grund',
          button: 'Aktivitätsprotokoll öffnen',
        },
        footer: {
          cause: '$t(email:footer.cause) du diese Veranstaltung leitest.',
        },
      },
      newsletter: {
        subject: 'Ein Administrator hat {{ name }} geöffnet',
        preview: 'Vorübergehender Administratorzugriff auf {{ name }}',
        text: {
          title: 'Ein Administrator hat {{ name }} geöffnet',
          information:
            'Ein Administrator hat vorübergehend Zugriff auf alles in diesem Newsletter, auch auf die Abonnenten. ' +
            'Der Zugriff endet automatisch nach {{ minutes }} Minuten.',
          reasonLabel: 'Angegebener Grund',
          button: 'Newsletter öffnen',
        },
        footer: {
          cause: '$t(email:footer.cause) dir dieser Newsletter gehört.',
        },
      },
      organization: {
        subject: 'Ein Administrator hat {{ name }} geöffnet',
        preview: 'Vorübergehender Administratorzugriff auf {{ name }}',
        text: {
          title: 'Ein Administrator hat {{ name }} geöffnet',
          information:
            'Ein Administrator hat vorübergehend Zugriff auf alles in dieser Organisation. ' +
            'Der Zugriff endet automatisch nach {{ minutes }} Minuten.',
          reasonLabel: 'Angegebener Grund',
          button: 'Organisation öffnen',
        },
        footer: {
          cause: '$t(email:footer.cause) du diese Organisation verwaltest.',
        },
      },
    },
  },
};
