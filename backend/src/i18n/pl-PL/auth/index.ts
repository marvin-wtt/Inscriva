export default {
  email: {
    confirmEmailChange: {
      subject: 'Potwierdź nowy adres e-mail',
      preview: 'Jedno kliknięcie i Twoje konto używa tego adresu.',
      text: {
        title: 'Potwierdź nowy adres e-mail',
        information:
          'Potwierdź, że {{email}} należy do Ciebie. Potem Twoje konto przejdzie na ten adres.',
        button: 'Potwierdź adres e-mail',
        accidental:
          'To nie Ty? Po prostu zignoruj tę wiadomość. Nic się nie zmieni.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) ten adres został podany jako nowy adres konta.',
      },
    },

    emailChangeRequested: {
      subject: 'Twój adres e-mail jest zmieniany',
      preview: 'Ktoś poprosił o przeniesienie Twojego konta na nowy adres.',
      text: {
        title: 'Twój adres e-mail jest zmieniany',
        information:
          'Dla Twojego konta zażądano zmiany adresu e-mail na {{email}}. Zmiana nastąpi po potwierdzeniu tego adresu. Jeśli to nie Ty, cofnij ją: zachowamy ten adres, wylogujemy wszystkie urządzenia i wyślemy Ci link do ustawienia nowego hasła.',
        button: 'Cofnij zmianę',
        accidental: 'To Ty? W takim razie nic nie musisz robić.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) adres e-mail Twojego konta jest zmieniany.',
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
      preview: 'Jedno kliknięcie i Twoje konto jest gotowe.',
      text: {
        title: 'Potwierdź swój adres e-mail',
        information:
          'Ostatni krok: potwierdź, że ten adres należy do Ciebie. Zaraz potem możesz się zalogować.',
        button: 'Potwierdź adres e-mail',
        accidental: 'Nie zakładasz konta? Po prostu zignoruj tę wiadomość.',
      },
      footer: {
        cause: '$t(email:footer.cause) utworzono konto z tym adresem.',
      },
    },
  },
};
