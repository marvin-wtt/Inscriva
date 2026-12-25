export default {
  expense: {
    fetch: { error: 'Fehler beim Abrufen der Ausgaben' },
    create: { error: 'Fehler beim Speichern der Ausgabe' },
    update: { error: 'Fehler beim Aktualisieren der Ausgabe' },
    delete: {
      success: 'Ausgabe gelöscht',
      error: 'Fehler beim Löschen der Ausgabe',
    },
  },
  payout: {
    unsign: {
      success: 'Unterschrift entfernt',
      error: 'Unterschrift konnte nicht entfernt werden',
    },
    sign: {
      success: 'Unterschrieben',
      error: 'Fehler beim Speichern der Unterschrift',
    },
    fetch: { error: 'Fehler beim Abrufen der Auszahlungen' },
    create: {
      success: 'Auszahlung erfasst',
      error: 'Fehler beim Erfassen der Auszahlung',
    },
    update: { error: 'Fehler beim Aktualisieren der Auszahlung' },
    regenerate: {
      success: 'Auszahlung neu erstellt',
      error: 'Auszahlung konnte nicht neu erstellt werden',
    },
    delete: {
      success: 'Auszahlung rückgängig gemacht',
      error: 'Fehler beim Rückgängigmachen der Auszahlung',
    },
  },
  income: {
    fetch: { error: 'Einnahmen konnten nicht geladen werden' },
    create: {
      success: 'Einnahme erfasst',
      error: 'Einnahme konnte nicht erfasst werden',
    },
    update: { error: 'Einnahme konnte nicht geändert werden' },
    delete: {
      success: 'Einnahme gelöscht',
      error: 'Einnahme konnte nicht gelöscht werden',
    },
  },
  financeFund: {
    fetch: { error: 'Kassen konnten nicht geladen werden' },
    create: { error: 'Kasse konnte nicht angelegt werden' },
    update: { error: 'Kasse konnte nicht gespeichert werden' },
    order: { error: 'Reihenfolge konnte nicht gespeichert werden' },
    delete: { error: 'Kasse konnte nicht gelöscht werden' },
    feeFunds: { error: 'Kassen für Beiträge konnten nicht gespeichert werden' },
  },
  fundTransfer: {
    fetch: { error: 'Umbuchungen konnten nicht geladen werden' },
    create: {
      success: 'Umbuchung erfasst',
      error: 'Umbuchung konnte nicht erfasst werden',
    },
    attach: {
      success: 'Dokument angehängt',
      error: 'Fehler beim Anhängen des Dokuments',
    },
    update: { error: 'Umbuchung konnte nicht gespeichert werden' },
    delete: {
      success: 'Umbuchung gelöscht',
      error: 'Umbuchung konnte nicht gelöscht werden',
    },
  },
  financeCategory: {
    fetch: { error: 'Fehler beim Abrufen der Kategorien' },
    create: { error: 'Fehler beim Erstellen der Kategorie' },
    update: { error: 'Fehler beim Aktualisieren der Kategorie' },
    order: { error: 'Fehler beim Sortieren der Kategorien' },
    delete: { error: 'Fehler beim Löschen der Kategorie' },
  },
  finance: {
    download: { error: 'Fehler beim Herunterladen des Exports' },
    downloadReceipts: {
      progress: 'Belegdateien werden vorbereitet...',
      success: 'Belegdateien heruntergeladen',
      error: 'Fehler beim Herunterladen der Belegdateien',
    },
    uploadReceipt: { error: 'Fehler beim Hochladen des Belegs' },
    uploadScan: {
      error: 'Fehler beim Hochladen der unterschriebenen Erklärung',
    },
    fetch: { error: 'Fehler beim Abrufen der Finanzen' },
    updateSettings: {
      success: 'Einstellungen gespeichert',
      error: 'Fehler beim Speichern der Einstellungen',
    },
    linkParty: {
      success: 'Dem Konto zugeordnet',
      error: 'Zuordnen fehlgeschlagen',
    },
  },
  fee: {
    fetch: { error: 'Fehler beim Abrufen der Teilnahmebeiträge' },
    record: {
      success: 'Zahlung erfasst',
      error: 'Fehler beim Erfassen der Zahlung',
    },
    amountDue: {
      success: 'Betrag gespeichert',
      error: 'Fehler beim Speichern des Betrags',
    },
    moveFunds: {
      success: 'Zahlungen verschoben',
      error: 'Fehler beim Verschieben der Zahlungen',
    },
    updatePayment: { error: 'Fehler beim Aktualisieren der Zahlung' },
    deletePayment: {
      success: 'Zahlung gelöscht',
      error: 'Fehler beim Löschen der Zahlung',
    },
    refund: {
      success: 'Erstattung erfasst',
      error: 'Fehler beim Erfassen der Erstattung',
    },
    deleteRefund: {
      success: 'Erstattung gelöscht',
      error: 'Fehler beim Löschen der Erstattung',
    },
    requestPayment: { error: 'Fehler beim Anfordern der Zahlung' },
    resendRequest: {
      success: 'Aufforderung erneut gesendet',
      error: 'Fehler beim erneuten Senden der Aufforderung',
    },
    sendReminder: {
      success: 'Erinnerung gesendet',
      error: 'Fehler beim Senden der Erinnerung',
    },
    changeDueDate: {
      success: 'Fälligkeit geändert',
      error: 'Fehler beim Ändern der Fälligkeit',
    },
    fetchCollection: {
      error: 'Fehler beim Laden der Einstellungen zu Zahlungsaufforderungen',
    },
    updateCollection: {
      success: 'Einstellungen gespeichert',
      error: 'Fehler beim Speichern der Einstellungen',
    },
  },
};
