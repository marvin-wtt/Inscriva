export default {
  email: {
    reason: '$t(email:footer.cause) zgłoszono Cię na to wydarzenie.',
    privacyLink: 'Informacje o ochronie danych dla tego wydarzenia',
    changes: {
      cleared: 'usunięto',
      file: 'plik zaktualizowany',
      sensitive: 'zmieniono',
    },
    payment: {
      payPage: 'Otwórz stronę płatności',
      bankTransfer: 'Przelew bankowy',
      holder: 'Właściciel rachunku',
      iban: 'IBAN',
      bic: 'BIC',
      amount: 'Kwota',
      reference: 'Tytuł przelewu',
      cash: 'Płatność gotówką {{amount}} na miejscu, kod {{reference}}.',
    },
    managerNotification: {
      accepted: {
        subject: 'Nowe zgłoszenie | {{ event.name }}',
        preview: 'Nowe zgłoszenie na {{ event.name }}',
        text: {
          title: 'Nowe zgłoszenie',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} właśnie zgłosił(a) się na {{ event.name }}. Zgłoszenie zostało przyjęte.',
          button: 'Pokaż zgłoszenie',
        },
        footer: {
          cause:
            '$t(email:footer.cause) jesteś osobą kontaktową dla tego wydarzenia.',
        },
      },
      waitlisted: {
        subject: 'Nowe zgłoszenie na liście oczekujących | {{ event.name }}',
        preview: 'Nowe zgłoszenie na liście oczekujących na {{ event.name }}',
        text: {
          title: 'Nowe zgłoszenie na liście oczekujących',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} właśnie zgłosił(a) się na {{ event.name }}. Brak wolnych miejsc, więc zgłoszenie trafiło na listę oczekujących.',
          button: 'Pokaż zgłoszenie',
        },
        footer: {
          cause:
            '$t(email:footer.cause) jesteś osobą kontaktową dla tego wydarzenia.',
        },
      },
      pending: {
        subject: 'Wymagane działanie: nowe zgłoszenie | {{ event.name }}',
        preview:
          'Nowe zgłoszenie na {{ event.name }} czeka na Twoją weryfikację',
        text: {
          title: 'Potrzebna Twoja weryfikacja',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} właśnie zgłosił(a) się na {{ event.name }}. Zgłoszenie pozostaje nierozpatrzone, dopóki go nie przyjmiesz lub nie wpiszesz na listę oczekujących.',
          button: 'Sprawdź zgłoszenie',
        },
        footer: {
          cause:
            '$t(email:footer.cause) jesteś osobą kontaktową dla tego wydarzenia.',
        },
      },
      review: {
        subject: 'Sprawdź przed przyjęciem: nowe zgłoszenie | {{ event.name }}',
        preview:
          'Nowe zgłoszenie na {{ event.name }} wymaga dokładnej weryfikacji',
        text: {
          title: 'Sprawdź to zgłoszenie przed przyjęciem',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} właśnie zgłosił(a) się na {{ event.name }}, ale przeglądarka pokazała inne brzmienie pytań zachowanych jako dowód niż zapisane. Zgłoszenie pozostaje nierozpatrzone. Porównaj obie wersje i wyjaśnij je z osobą zgłaszającą, zanim je przyjmiesz.',
          button: 'Sprawdź zgłoszenie',
        },
        footer: {
          cause:
            '$t(email:footer.cause) jesteś osobą kontaktową dla tego wydarzenia.',
        },
      },
    },
    messageBounced: {
      subject: 'Wiadomość niedostarczona | {{ event.name }}',
      preview:
        'Nie udało się dostarczyć wiadomości do {{ recipient }} dla {{ event.name }}',
      text: {
        title: 'Twoja wiadomość nie została dostarczona',
        information:
          'Nie udało się dostarczyć „{{ messageSubject }}” do {{ recipient }} dla {{ event.name }}. Sprawdź adres e-mail tego zgłoszenia.',
        button: 'Pokaż zgłoszenia',
      },
      footer: {
        cause:
          '$t(email:footer.cause) jesteś osobą kontaktową dla tego wydarzenia.',
      },
    },
  },
  export: {
    readme: {
      title: 'Twoje dane dla {{eventName}}',
      intro:
        'To archiwum zawiera wszystko, co jest zapisane o zgłoszeniu {{name}} na {{eventName}}, według stanu na {{exportedAt}}.',
      json: 'wszystkie dane w formacie do odczytu maszynowego',
      csv: 'twoje odpowiedzi z formularza, jedna w wierszu',
      files: 'pliki przesłane ze zgłoszeniem',
      proof:
        'dokumenty, do których odsyłają pytania zachowane jako dowód, w wyświetlonej wersji',
      emails: 'e-maile wysłane do ciebie w tej sprawie',
      contact:
        'Pytania dotyczące twoich danych kieruj do organizatora wydarzenia.',
    },
    column: {
      question: 'Pytanie',
      answer: 'Odpowiedź',
    },
  },
};
