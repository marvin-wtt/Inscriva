export default {
  expense: {
    fetch: { error: 'Nie udało się pobrać wydatków' },
    create: { error: 'Nie udało się zapisać wydatku' },
    update: { error: 'Nie udało się zaktualizować wydatku' },
    delete: {
      success: 'Wydatek usunięty',
      error: 'Nie udało się usunąć wydatku',
    },
  },
  payout: {
    unsign: {
      success: 'Podpis usunięty',
      error: 'Nie udało się usunąć podpisu',
    },
    sign: { success: 'Podpisano', error: 'Nie udało się zapisać podpisu' },
    fetch: { error: 'Nie udało się pobrać wypłat' },
    create: {
      success: 'Wypłata zapisana',
      error: 'Nie udało się zapisać wypłaty',
    },
    update: { error: 'Nie udało się zaktualizować wypłaty' },
    regenerate: {
      success: 'Wypłata utworzona ponownie',
      error: 'Nie udało się ponownie utworzyć wypłaty',
    },
    delete: {
      success: 'Wypłata cofnięta',
      error: 'Nie udało się cofnąć wypłaty',
    },
  },
  income: {
    fetch: { error: 'Nie udało się pobrać przychodów' },
    create: {
      success: 'Przychód zapisany',
      error: 'Nie udało się zapisać przychodu',
    },
    update: { error: 'Nie udało się zmienić przychodu' },
    delete: {
      success: 'Przychód usunięty',
      error: 'Nie udało się usunąć przychodu',
    },
  },
  financeFund: {
    fetch: { error: 'Nie udało się pobrać kas' },
    create: { error: 'Nie udało się utworzyć kasy' },
    update: { error: 'Nie udało się zaktualizować kasy' },
    order: { error: 'Nie udało się zmienić kolejności kas' },
    delete: { error: 'Nie udało się usunąć kasy' },
    feeFunds: { error: 'Nie udało się zapisać kas dla opłat' },
  },
  fundTransfer: {
    fetch: { error: 'Nie udało się pobrać przeniesień' },
    create: {
      success: 'Przeniesienie zapisane',
      error: 'Nie udało się zapisać przeniesienia',
    },
    attach: {
      success: 'Dokument dołączony',
      error: 'Nie udało się dołączyć dokumentu',
    },
    update: { error: 'Nie udało się zaktualizować przeniesienia' },
    delete: {
      success: 'Przeniesienie usunięte',
      error: 'Nie udało się usunąć przeniesienia',
    },
  },
  financeCategory: {
    fetch: { error: 'Nie udało się pobrać kategorii' },
    create: { error: 'Nie udało się utworzyć kategorii' },
    update: { error: 'Nie udało się zaktualizować kategorii' },
    order: { error: 'Nie udało się posortować kategorii' },
    delete: { error: 'Nie udało się usunąć kategorii' },
  },
  finance: {
    download: { error: 'Nie udało się pobrać eksportu' },
    downloadReceipts: {
      progress: 'Przygotowywanie plików paragonów...',
      success: 'Pliki paragonów pobrane',
      error: 'Nie udało się pobrać plików paragonów',
    },
    uploadReceipt: { error: 'Nie udało się przesłać paragonu' },
    uploadScan: { error: 'Nie udało się przesłać podpisanego rozliczenia' },
    fetch: { error: 'Nie udało się pobrać finansów' },
    updateSettings: {
      success: 'Ustawienia zapisane',
      error: 'Nie udało się zapisać ustawień',
    },
    linkParty: {
      success: 'Przypisano do konta',
      error: 'Nie udało się przypisać',
    },
  },
  fee: {
    fetch: { error: 'Nie udało się pobrać opłat za udział' },
    record: {
      success: 'Płatność zarejestrowana',
      error: 'Nie udało się zarejestrować płatności',
    },
    amountDue: {
      success: 'Kwota należna zapisana',
      error: 'Nie udało się zapisać kwoty należnej',
    },
    moveFunds: {
      success: 'Wpłaty przeniesione',
      error: 'Nie udało się przenieść wpłat',
    },
    updatePayment: { error: 'Nie udało się zaktualizować płatności' },
    deletePayment: {
      success: 'Płatność usunięta',
      error: 'Nie udało się usunąć płatności',
    },
    refund: {
      success: 'Zwrot zarejestrowany',
      error: 'Nie udało się zarejestrować zwrotu',
    },
    deleteRefund: {
      success: 'Zwrot usunięty',
      error: 'Nie udało się usunąć zwrotu',
    },
    requestPayment: { error: 'Nie udało się wysłać prośby o płatność' },
    resendRequest: {
      success: 'Prośba wysłana ponownie',
      error: 'Nie udało się ponownie wysłać prośby',
    },
    sendReminder: {
      success: 'Przypomnienie wysłane',
      error: 'Nie udało się wysłać przypomnienia',
    },
    changeDueDate: {
      success: 'Termin zmieniony',
      error: 'Nie udało się zmienić terminu',
    },
    fetchCollection: {
      error: 'Nie udało się pobrać ustawień próśb o płatność',
    },
    updateCollection: {
      success: 'Ustawienia zapisane',
      error: 'Nie udało się zapisać ustawień',
    },
  },
};
