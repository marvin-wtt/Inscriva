export default {
  email: {
    confirmEmailChange: {
      subject: 'Potwierdź nowy adres e-mail',
      preview: 'Potwierdź nowy adres, aby zacząć go używać.',
      text: {
        title: 'Potwierdź nowy adres e-mail',
        information:
          'Adres e-mail Twojego konta ma zostać zmieniony na {{email}}. Potwierdź go, aby Twoje konto mogło przejść na ten adres.',
        button: 'Potwierdź adres e-mail',
        accidental:
          'To nie Ty? Po prostu zignoruj tę wiadomość. Nic się nie zmieni.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) ten adres został podany jako nowy adres konta.',
      },
    },

    securityNotice: {
      button: 'Zresetuj hasło',
      accidental:
        'To nie Ty? Natychmiast zresetuj hasło, a potem sprawdź ustawienia bezpieczeństwa.',
      cause:
        '$t(email:footer.cause) zmieniły się ustawienia bezpieczeństwa Twojego konta.',
      passwordChanged: {
        subject: 'Twoje hasło zostało zmienione',
        information:
          'Hasło do Twojego konta zostało zmienione. Jeśli to Ty, nic nie musisz robić.',
      },
      twoFactorEnabled: {
        subject: 'Uwierzytelnianie dwuskładnikowe jest włączone',
        information:
          'Dla Twojego konta włączono uwierzytelnianie dwuskładnikowe. Jeśli to Ty, nic nie musisz robić.',
      },
      twoFactorDisabled: {
        subject: 'Uwierzytelnianie dwuskładnikowe jest wyłączone',
        information:
          'Dla Twojego konta wyłączono uwierzytelnianie dwuskładnikowe. Jeśli to Ty, nic nie musisz robić.',
      },
      recoveryCodesRegenerated: {
        subject: 'Utworzono nowe kody odzyskiwania',
        information:
          'Dla Twojego konta utworzono nowe kody odzyskiwania; stare już nie działają. Jeśli to Ty, nic nie musisz robić.',
      },
      passkeyAdded: {
        subject: 'Dodano klucz dostępu',
        information:
          'Do Twojego konta dodano klucz dostępu. Jeśli to Ty, nic nie musisz robić.',
      },
      passkeyRemoved: {
        subject: 'Usunięto klucz dostępu',
        information:
          'Z Twojego konta usunięto klucz dostępu. Jeśli to Ty, nic nie musisz robić.',
      },
      emailChanged: {
        subject: 'Twój adres e-mail został zmieniony',
        information:
          'Adres e-mail Twojego konta zmieniono na {{email}}, więc wiadomości nie będą już tu przychodzić. Jeśli to Ty, nic nie musisz robić.',
        button: 'Zaloguj się',
        accidental:
          'To nie Ty? Natychmiast skontaktuj się z administratorem: reset hasła trafiłby teraz na nowy adres.',
      },
    },

    accountExists: {
      subject: 'Masz już konto',
      preview: 'Ktoś próbował założyć konto z tym adresem.',
      text: {
        title: 'Masz już konto',
        information:
          'Ktoś próbował założyć nowe konto z tym adresem e-mail. Masz już konto: zaloguj się lub zresetuj hasło, jeśli go nie pamiętasz.',
        button: 'Zaloguj się',
        accidental:
          'To nie Ty? Po prostu zignoruj tę wiadomość. Nic się nie zmieniło.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) ktoś próbował założyć konto z tym adresem.',
      },
    },

    resetPassword: {
      subject: 'Zresetuj hasło',
      preview: 'Ustaw nowe hasło, aby odzyskać dostęp do konta.',
      text: {
        title: 'Zresetuj hasło',
        information:
          'Nie pamiętasz hasła? Nic nie szkodzi. Ustaw nowe za pomocą przycisku poniżej.',
        button: 'Ustaw nowe hasło',
        accidental:
          'To nie Ty? Po prostu zignoruj tę wiadomość. Twoje hasło pozostanie bez zmian.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) poproszono o nowe hasło do Twojego konta.',
      },
    },

    verifyEmail: {
      subject: 'Potwierdź swój adres e-mail',
      preview: 'Potwierdź swój adres, aby dokończyć zakładanie konta.',
      text: {
        title: 'Potwierdź swój adres e-mail',
        information:
          'Dziękujemy za założenie konta. Potwierdź swój adres e-mail, aby dokończyć jego konfigurację. Zaraz potem możesz się zalogować.',
        button: 'Potwierdź adres e-mail',
        accidental: 'Nie zakładasz konta? Po prostu zignoruj tę wiadomość.',
      },
      footer: {
        cause: '$t(email:footer.cause) utworzono konto z tym adresem.',
      },
    },
  },
};
