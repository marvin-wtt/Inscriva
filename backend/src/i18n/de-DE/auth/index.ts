export default {
  email: {
    confirmEmailChange: {
      subject: 'Bestätige deine neue E-Mail-Adresse',
      preview: 'Ein Klick, und dein Konto nutzt diese Adresse.',
      text: {
        title: 'Bestätige deine neue E-Mail-Adresse',
        information:
          'Bestätige, dass {{email}} dir gehört. Danach wechselt dein Konto zu dieser Adresse.',
        button: 'E-Mail-Adresse bestätigen',
        accidental:
          'Hast du das nicht angefordert? Ignoriere diese E-Mail einfach. Es ändert sich nichts.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) diese Adresse als neue Adresse eines Kontos eingetragen wurde.',
      },
    },

    emailChangeRequested: {
      subject: 'Deine E-Mail-Adresse wird geändert',
      preview: 'Jemand möchte dein Konto auf eine neue Adresse umstellen.',
      text: {
        title: 'Deine E-Mail-Adresse wird geändert',
        information:
          'Für dein Konto wurde ein Wechsel der E-Mail-Adresse zu {{email}} angefordert. Er gilt, sobald diese Adresse bestätigt ist. Warst du das nicht, mach ihn rückgängig: Wir behalten diese Adresse, melden alle Geräte ab und schicken dir einen Link für ein neues Passwort.',
        button: 'Änderung rückgängig machen',
        accidental: 'Warst du das? Dann musst du nichts tun.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) die E-Mail-Adresse deines Kontos geändert wird.',
      },
    },

    securityNotice: {
      button: 'Passwort zurücksetzen',
      accidental:
        'Warst du das nicht? Setze sofort dein Passwort zurück und prüfe deine Sicherheitseinstellungen.',
      cause:
        '$t(email:footer.cause) sich die Sicherheitseinstellungen deines Kontos geändert haben.',
      passwordChanged: {
        subject: 'Dein Passwort wurde geändert',
        information:
          'Das Passwort deines Kontos wurde geändert. Warst du das, musst du nichts tun.',
      },
      twoFactorEnabled: {
        subject: 'Zwei-Faktor-Authentifizierung ist an',
        information:
          'Für dein Konto wurde die Zwei-Faktor-Authentifizierung eingeschaltet. Warst du das, musst du nichts tun.',
      },
      twoFactorDisabled: {
        subject: 'Zwei-Faktor-Authentifizierung ist aus',
        information:
          'Für dein Konto wurde die Zwei-Faktor-Authentifizierung ausgeschaltet. Warst du das, musst du nichts tun.',
      },
      recoveryCodesRegenerated: {
        subject: 'Neue Wiederherstellungscodes erstellt',
        information:
          'Für dein Konto wurden neue Wiederherstellungscodes erstellt; die alten gelten nicht mehr. Warst du das, musst du nichts tun.',
      },
      passkeyAdded: {
        subject: 'Ein Passkey wurde hinzugefügt',
        information:
          'Deinem Konto wurde ein Passkey hinzugefügt. Warst du das, musst du nichts tun.',
      },
      passkeyRemoved: {
        subject: 'Ein Passkey wurde entfernt',
        information:
          'Von deinem Konto wurde ein Passkey entfernt. Warst du das, musst du nichts tun.',
      },
    },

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
