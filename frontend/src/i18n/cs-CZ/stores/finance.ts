export default {
  expense: {
    fetch: { error: 'Načtení výdajů se nezdařilo' },
    create: { error: 'Uložení výdaje se nezdařilo' },
    update: { error: 'Úprava výdaje se nezdařila' },
    delete: {
      success: 'Výdaj smazán',
      error: 'Smazání výdaje se nezdařilo',
    },
  },
  payout: {
    unsign: {
      success: 'Podpis odebrán',
      error: 'Podpis se nepodařilo odebrat',
    },
    sign: { success: 'Podepsáno', error: 'Uložení podpisu se nezdařilo' },
    fetch: { error: 'Načtení výplat se nezdařilo' },
    create: {
      success: 'Výplata zaznamenána',
      error: 'Zaznamenání výplaty se nezdařilo',
    },
    update: { error: 'Úprava výplaty se nezdařila' },
    regenerate: {
      success: 'Výplata vytvořena znovu',
      error: 'Výplatu se nepodařilo vytvořit znovu',
    },
    delete: {
      success: 'Výplata zrušena',
      error: 'Zrušení výplaty se nezdařilo',
    },
  },
  income: {
    fetch: { error: 'Příjmy se nepodařilo načíst' },
    create: {
      success: 'Příjem zaznamenán',
      error: 'Příjem se nepodařilo zaznamenat',
    },
    update: { error: 'Příjem se nepodařilo upravit' },
    delete: { success: 'Příjem smazán', error: 'Příjem se nepodařilo smazat' },
  },
  financeFund: {
    fetch: { error: 'Pokladny se nepodařilo načíst' },
    create: { error: 'Pokladnu se nepodařilo vytvořit' },
    update: { error: 'Pokladnu se nepodařilo upravit' },
    order: { error: 'Pořadí pokladen se nepodařilo uložit' },
    delete: { error: 'Pokladnu se nepodařilo smazat' },
    feeFunds: { error: 'Pokladny pro poplatky se nepodařilo uložit' },
  },
  fundTransfer: {
    fetch: { error: 'Převody se nepodařilo načíst' },
    create: {
      success: 'Převod zaznamenán',
      error: 'Převod se nepodařilo zaznamenat',
    },
    attach: {
      success: 'Dokument přiložen',
      error: 'Dokument se nepodařilo přiložit',
    },
    update: { error: 'Převod se nepodařilo upravit' },
    delete: {
      success: 'Převod smazán',
      error: 'Převod se nepodařilo smazat',
    },
  },
  financeCategory: {
    fetch: { error: 'Načtení kategorií se nezdařilo' },
    create: { error: 'Vytvoření kategorie se nezdařilo' },
    update: { error: 'Úprava kategorie se nezdařila' },
    order: { error: 'Seřazení kategorií se nezdařilo' },
    delete: { error: 'Smazání kategorie se nezdařilo' },
  },
  finance: {
    download: { error: 'Stažení exportu se nezdařilo' },
    downloadReceipts: {
      progress: 'Připravují se soubory dokladů...',
      success: 'Soubory dokladů staženy',
      error: 'Stažení souborů dokladů se nezdařilo',
    },
    uploadReceipt: { error: 'Nahrání dokladu se nezdařilo' },
    uploadScan: { error: 'Nahrání podepsaného vyúčtování se nezdařilo' },
    fetch: { error: 'Načtení financí se nezdařilo' },
    updateSettings: {
      success: 'Nastavení uloženo',
      error: 'Uložení nastavení se nezdařilo',
    },
    linkParty: {
      success: 'Přiřazeno k účtu',
      error: 'Přiřazení se nezdařilo',
    },
  },
  fee: {
    fetch: { error: 'Načtení účastnických poplatků se nezdařilo' },
    record: {
      success: 'Platba zaznamenána',
      error: 'Zaznamenání platby se nezdařilo',
    },
    amountDue: {
      success: 'Dlužná částka uložena',
      error: 'Uložení dlužné částky se nezdařilo',
    },
    moveFunds: {
      success: 'Platby přesunuty',
      error: 'Platby se nepodařilo přesunout',
    },
    updatePayment: { error: 'Úprava platby se nezdařila' },
    deletePayment: {
      success: 'Platba smazána',
      error: 'Smazání platby se nezdařilo',
    },
    refund: {
      success: 'Vrácení zaznamenáno',
      error: 'Zaznamenání vrácení se nezdařilo',
    },
    deleteRefund: {
      success: 'Vrácení smazáno',
      error: 'Smazání vrácení se nezdařilo',
    },
    requestPayment: { error: 'Nepodařilo se vyžádat platbu' },
    resendRequest: {
      success: 'Výzva odeslána znovu',
      error: 'Výzvu se nepodařilo znovu odeslat',
    },
    sendReminder: {
      success: 'Upomínka odeslána',
      error: 'Nepodařilo se odeslat upomínku',
    },
    changeDueDate: {
      success: 'Splatnost změněna',
      error: 'Nepodařilo se změnit splatnost',
    },
    fetchCollection: { error: 'Nepodařilo se načíst nastavení výzev k platbě' },
    updateCollection: {
      success: 'Nastavení uloženo',
      error: 'Nepodařilo se uložit nastavení',
    },
  },
};
