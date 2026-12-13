export default {
  email: {
    granted: {
      event: {
        subject: 'Administrator otworzył {{ name }}',
        preview: 'Tymczasowy dostęp administratora do {{ name }}',
        text: {
          title: 'Administrator otworzył {{ name }}',
          information:
            'Administrator ma tymczasowy dostęp do wszystkiego w tym wydarzeniu, także do zgłoszeń. ' +
            'Dostęp wygaśnie automatycznie po {{ minutes }} minutach. Wprowadzone przez niego zmiany pojawią się w dzienniku aktywności.',
          reasonLabel: 'Podany powód',
          button: 'Otwórz dziennik aktywności',
        },
        footer: {
          cause: '$t(email:footer.cause) kierujesz tym wydarzeniem.',
        },
      },
      newsletter: {
        subject: 'Administrator otworzył {{ name }}',
        preview: 'Tymczasowy dostęp administratora do {{ name }}',
        text: {
          title: 'Administrator otworzył {{ name }}',
          information:
            'Administrator ma tymczasowy dostęp do wszystkiego w tym newsletterze, także do subskrybentów. ' +
            'Dostęp wygaśnie automatycznie po {{ minutes }} minutach.',
          reasonLabel: 'Podany powód',
          button: 'Otwórz newsletter',
        },
        footer: {
          cause: '$t(email:footer.cause) jesteś właścicielem tego newslettera.',
        },
      },
      organization: {
        subject: 'Administrator otworzył {{ name }}',
        preview: 'Tymczasowy dostęp administratora do {{ name }}',
        text: {
          title: 'Administrator otworzył {{ name }}',
          information:
            'Administrator ma tymczasowy dostęp do wszystkiego w tej organizacji. ' +
            'Dostęp wygaśnie automatycznie po {{ minutes }} minutach.',
          reasonLabel: 'Podany powód',
          button: 'Otwórz organizację',
        },
        footer: {
          cause: '$t(email:footer.cause) zarządzasz tą organizacją.',
        },
      },
    },
  },
};
