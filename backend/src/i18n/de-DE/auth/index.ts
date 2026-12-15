export default {
  email: {
    accountExists: {
      subject: 'Du hast bereits ein Konto',
      preview: 'Jemand wollte mit dieser Adresse ein Konto erstellen.',
      text: {
        title: 'Du hast bereits ein Konto',
        information:
          'Jemand wollte mit dieser E-Mail-Adresse ein neues Konto erstellen. Du hast schon eins: Melde dich an oder setze dein Passwort zurück, falls du es vergessen hast.',
        button: 'Anmelden',
        accidental:
          'Das warst nicht du? Ignoriere diese E-Mail einfach. Es hat sich nichts geändert.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) jemand mit dieser Adresse ein Konto erstellen wollte.',
      },
    },

    resetPassword: {
      subject: 'Setze dein Passwort zurück',
      preview: 'Wähle ein neues Passwort, um wieder Zugriff zu bekommen.',
      text: {
        title: 'Setze dein Passwort zurück',
        information:
          'Passwort vergessen? Kein Problem. Wähle über den Button ein neues.',
        button: 'Neues Passwort wählen',
        accidental:
          'Du hast das nicht angefordert? Dann ignoriere diese E-Mail einfach. Dein Passwort bleibt unverändert.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) für dein Konto ein neues Passwort angefordert wurde.',
      },
    },

    verifyEmail: {
      subject: 'Bestätige deine E-Mail-Adresse',
      preview: 'Ein Klick und dein Konto ist startklar.',
      text: {
        title: 'Bestätige deine E-Mail-Adresse',
        information:
          'Nur noch ein Schritt: Bestätige, dass diese Adresse dir gehört. Danach kannst du dich direkt anmelden.',
        button: 'E-Mail-Adresse bestätigen',
        accidental:
          'Du hast kein Konto erstellt? Dann ignoriere diese E-Mail einfach.',
      },
      footer: {
        cause: '$t(email:footer.cause) du ein Konto erstellt hast.',
      },
    },
  },
};
