export default {
  email: {
    reason: '$t(email:footer.cause) jsi přihlášen(a) na tuto akci.',
    privacyLink: 'Informace o ochraně osobních údajů pro tuto akci',
    changes: {
      cleared: 'odstraněno',
      file: 'soubor aktualizován',
      sensitive: 'změněno',
    },
    payment: {
      payPage: 'Otevřít platební stránku',
      bankTransfer: 'Bankovní převod',
      holder: 'Majitel účtu',
      iban: 'IBAN',
      bic: 'BIC',
      amount: 'Částka',
      reference: 'Zpráva pro příjemce',
      cash: 'Platba {{amount}} v hotovosti na místě, kód {{reference}}.',
    },
    managerNotification: {
      accepted: {
        subject: 'Nová přihláška | {{ event.name }}',
        preview: 'Nová přihláška na {{ event.name }}',
        text: {
          title: 'Nová přihláška',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} se právě přihlásil/a na {{ event.name }}. Přihláška byla přijata.',
          button: 'Zobrazit přihlášku',
        },
        footer: {
          cause: '$t(email:footer.cause) jsi kontaktní osobou této akce.',
        },
      },
      waitlisted: {
        subject: 'Nová přihláška na čekací listině | {{ event.name }}',
        preview: 'Nová přihláška na čekací listině akce {{ event.name }}',
        text: {
          title: 'Nová přihláška na čekací listině',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} se právě přihlásil/a na {{ event.name }}. Volná místa už nejsou, proto je přihláška na čekací listině.',
          button: 'Zobrazit přihlášku',
        },
        footer: {
          cause: '$t(email:footer.cause) jsi kontaktní osobou této akce.',
        },
      },
      pending: {
        subject: 'Vyžaduje akci: nová přihláška | {{ event.name }}',
        preview: 'Nová přihláška na {{ event.name }} čeká na tvou kontrolu',
        text: {
          title: 'Je potřeba tvá kontrola',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} se právě přihlásil/a na {{ event.name }}. Přihláška zůstane nevyřízená, dokud ji nepřijmeš nebo nezařadíš na čekací listinu.',
          button: 'Zkontrolovat přihlášku',
        },
        footer: {
          cause: '$t(email:footer.cause) jsi kontaktní osobou této akce.',
        },
      },
      review: {
        subject: 'Před přijetím zkontroluj: nová přihláška | {{ event.name }}',
        preview:
          'Nová přihláška na {{ event.name }} potřebuje pečlivou kontrolu',
        text: {
          title: 'Zkontroluj tuto přihlášku, než ji přijmeš',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} se právě přihlásil/a na {{ event.name }}, ale prohlížeč zobrazil jiné znění otázek uložených jako doklad, než jaké je uložené. Přihláška zůstane nevyřízená. Porovnej obě verze a vyjasni je s přihlášenou osobou, než ji přijmeš.',
          button: 'Zkontrolovat přihlášku',
        },
        footer: {
          cause: '$t(email:footer.cause) jsi kontaktní osobou této akce.',
        },
      },
    },
    messageBounced: {
      subject: 'Zpráva nedoručena | {{ event.name }}',
      preview:
        'Zprávu pro {{ recipient }} k akci {{ event.name }} se nepodařilo doručit',
      text: {
        title: 'Tvoje zpráva nebyla doručena',
        information:
          '„{{ messageSubject }}“ pro {{ recipient }} k akci {{ event.name }} se nepodařilo doručit. Zkontroluj e-mailovou adresu této přihlášky.',
        button: 'Zobrazit přihlášky',
      },
      footer: {
        cause: '$t(email:footer.cause) jsi kontaktní osobou této akce.',
      },
    },
  },
  export: {
    readme: {
      title: 'Tvoje údaje pro {{eventName}}',
      intro:
        'Tento archiv obsahuje vše, co je uloženo o přihlášce {{name}} na {{eventName}}, ke dni {{exportedAt}}.',
      json: 'všechny údaje ve strojově čitelném formátu',
      csv: 'tvoje odpovědi ve formuláři, jedna na řádek',
      files: 'soubory nahrané s přihláškou',
      proof:
        'dokumenty, na které odkazují otázky uložené jako doklad, tak jak byly zobrazeny',
      emails: 'e-maily, které ti k ní byly odeslány',
      contact: 'S dotazy k tvým údajům se obracej na pořadatele akce.',
    },
    column: {
      question: 'Otázka',
      answer: 'Odpověď',
    },
  },
};
