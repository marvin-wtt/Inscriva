export default {
  email: {
    confirmEmailChange: {
      subject: 'Potvrď svou novou e-mailovou adresu',
      preview: 'Jedno kliknutí a tvůj účet používá tuto adresu.',
      text: {
        title: 'Potvrď svou novou e-mailovou adresu',
        information:
          'Potvrď, že {{email}} patří tobě. Pak tvůj účet přejde na tuto adresu.',
        button: 'Potvrdit e-mailovou adresu',
        accidental:
          'Nežádal(a) jsi o to? Jednoduše tento e-mail ignoruj. Nic se nezmění.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) tato adresa byla zadána jako nová adresa účtu.',
      },
    },

    emailChangeRequested: {
      subject: 'Tvoje e-mailová adresa se mění',
      preview: 'Někdo požádal o převedení tvého účtu na novou adresu.',
      text: {
        title: 'Tvoje e-mailová adresa se mění',
        information:
          'Pro tvůj účet byla vyžádána změna e-mailové adresy na {{email}}. Změna platí, jakmile bude tato adresa potvrzena. Pokud jsi to nebyl(a) ty, vrať ji zpět: ponecháme tuto adresu, odhlásíme všechna zařízení a pošleme ti odkaz na nové heslo.',
        button: 'Vrátit změnu',
        accidental: 'Byl(a) jsi to ty? Pak nemusíš nic dělat.',
      },
      footer: {
        cause: '$t(email:footer.cause) se mění e-mailová adresa tvého účtu.',
      },
    },

    securityNotice: {
      button: 'Obnovit heslo',
      accidental:
        'Nebyl(a) jsi to ty? Hned si obnov heslo a pak zkontroluj nastavení zabezpečení.',
      cause:
        '$t(email:footer.cause) se změnilo nastavení zabezpečení tvého účtu.',
      passwordChanged: {
        subject: 'Tvoje heslo bylo změněno',
        information:
          'Heslo k tvému účtu bylo změněno. Pokud jsi to byl(a) ty, nemusíš nic dělat.',
      },
      twoFactorEnabled: {
        subject: 'Dvoufázové ověření je zapnuté',
        information:
          'Pro tvůj účet bylo zapnuto dvoufázové ověření. Pokud jsi to byl(a) ty, nemusíš nic dělat.',
      },
      twoFactorDisabled: {
        subject: 'Dvoufázové ověření je vypnuté',
        information:
          'Pro tvůj účet bylo vypnuto dvoufázové ověření. Pokud jsi to byl(a) ty, nemusíš nic dělat.',
      },
      recoveryCodesRegenerated: {
        subject: 'Byly vytvořeny nové obnovovací kódy',
        information:
          'Pro tvůj účet byly vytvořeny nové obnovovací kódy; ty staré už neplatí. Pokud jsi to byl(a) ty, nemusíš nic dělat.',
      },
      passkeyAdded: {
        subject: 'Byl přidán přístupový klíč',
        information:
          'K tvému účtu byl přidán přístupový klíč. Pokud jsi to byl(a) ty, nemusíš nic dělat.',
      },
      passkeyRemoved: {
        subject: 'Byl odebrán přístupový klíč',
        information:
          'Z tvého účtu byl odebrán přístupový klíč. Pokud jsi to byl(a) ty, nemusíš nic dělat.',
      },
    },

    accountExists: {
      subject: 'Už máš účet',
      preview: 'Někdo se pokusil vytvořit účet s touto adresou.',
      text: {
        title: 'Už máš účet',
        information:
          'Někdo se pokusil vytvořit nový účet s touto e-mailovou adresou. Účet už máš: přihlas se, nebo si obnov heslo, pokud jsi ho zapomněl(a).',
        button: 'Přihlásit se',
        accidental:
          'Nebyl(a) jsi to ty? Jednoduše tento e-mail ignoruj. Nic se nezměnilo.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) se někdo pokusil vytvořit účet s touto adresou.',
      },
    },

    resetPassword: {
      subject: 'Obnov si heslo',
      preview: 'Nastav si nové heslo a získej zpět přístup ke svému účtu.',
      text: {
        title: 'Obnov si heslo',
        information:
          'Zapomněl(a) jsi heslo? Nevadí. Nastav si nové pomocí tlačítka níže.',
        button: 'Nastavit nové heslo',
        accidental:
          'Nežádal(a) jsi o to? Jednoduše tento e-mail ignoruj. Tvoje heslo zůstane beze změny.',
      },
      footer: {
        cause: '$t(email:footer.cause) bylo pro tvůj účet vyžádáno nové heslo.',
      },
    },

    verifyEmail: {
      subject: 'Potvrď svou e-mailovou adresu',
      preview: 'Jedno kliknutí a tvůj účet je připravený.',
      text: {
        title: 'Potvrď svou e-mailovou adresu',
        information:
          'Poslední krok: potvrď, že tato adresa patří tobě. Hned potom se můžeš přihlásit.',
        button: 'Potvrdit e-mailovou adresu',
        accidental: 'Nezakládal(a) jsi účet? Jednoduše tento e-mail ignoruj.',
      },
      footer: {
        cause: '$t(email:footer.cause) byl s touto adresou vytvořen účet.',
      },
    },
  },
};
