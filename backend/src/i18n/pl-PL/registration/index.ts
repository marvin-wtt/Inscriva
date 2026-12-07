export default {
  email: {
    reason: '$t(email:footer.cause) zgłoszono Cię na to wydarzenie.',
    privacyLink: 'Informacje o ochronie danych dla tego wydarzenia',
    changes: {
      cleared: 'usunięto',
      file: 'plik zaktualizowany',
      sensitive: 'zmieniono',
    },
    managerNotification: {
      subject: 'Nowe zgłoszenie | {{ event.name }}',
      preview: 'Nowe zgłoszenie na {{ event.name }}',
      text: {
        title: 'Nowe zgłoszenie',
        information:
          '{{ registration.firstName }} {{ registration.lastName }} właśnie zgłosił(a) się na {{ event.name }}.',
        button: 'Pokaż zgłoszenia',
      },
      footer: {
        cause:
          '$t(email:footer.cause) jesteś osobą kontaktową dla tego wydarzenia.',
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
