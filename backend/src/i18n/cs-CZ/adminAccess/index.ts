export default {
  email: {
    granted: {
      event: {
        subject: 'Administrátor otevřel {{ name }}',
        preview: 'Dočasný přístup administrátora k {{ name }}',
        text: {
          title: 'Administrátor otevřel {{ name }}',
          information:
            'Administrátor má dočasný přístup ke všemu v této akci, včetně přihlášek. ' +
            'Přístup automaticky skončí po {{ minutes }} minutách. Jeho změny se zobrazí v deníku aktivit.',
          reasonLabel: 'Uvedený důvod',
          button: 'Otevřít deník aktivit',
        },
        footer: {
          cause: '$t(email:footer.cause) vedeš tuto akci.',
        },
      },
      newsletter: {
        subject: 'Administrátor otevřel {{ name }}',
        preview: 'Dočasný přístup administrátora k {{ name }}',
        text: {
          title: 'Administrátor otevřel {{ name }}',
          information:
            'Administrátor má dočasný přístup ke všemu v tomto newsletteru, včetně odběratelů. ' +
            'Přístup automaticky skončí po {{ minutes }} minutách.',
          reasonLabel: 'Uvedený důvod',
          button: 'Otevřít newsletter',
        },
        footer: {
          cause: '$t(email:footer.cause) jsi vlastníkem tohoto newsletteru.',
        },
      },
      organization: {
        subject: 'Administrátor otevřel {{ name }}',
        preview: 'Dočasný přístup administrátora k {{ name }}',
        text: {
          title: 'Administrátor otevřel {{ name }}',
          information:
            'Administrátor má dočasný přístup ke všemu v této organizaci. ' +
            'Přístup automaticky skončí po {{ minutes }} minutách.',
          reasonLabel: 'Uvedený důvod',
          button: 'Otevřít organizaci',
        },
        footer: {
          cause: '$t(email:footer.cause) spravuješ tuto organizaci.',
        },
      },
    },
  },
};
