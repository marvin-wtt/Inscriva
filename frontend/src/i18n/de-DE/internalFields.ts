export default {
  title: 'Interne Felder',
  subtitle: 'Notizen deines Teams zu jeder Person. Teilnehmende sehen sie nie.',
  learnMore: 'Mehr erfahren',
  examples: 'Zum Beispiel: Angekommen, Bar bezahlt, Sitzplatz im Bus',
  new: 'Neues Feld',
  more: 'Weitere Aktionen',
  sensitive: 'Sensibel',
  yes: 'Ja',
  archived: 'Archiviert',
  showArchived: 'Archiviert ({count})',
  type: {
    CHECKBOX: 'Kontrollkästchen',
    TEXT: 'Text',
    CHOICE: 'Auswahl',
    NUMBER: 'Zahl',
    DATE: 'Datum',
    FILE: 'Datei',
  },
  typeHint: {
    CHECKBOX: 'Ja oder nein',
    TEXT: 'Eine Notiz',
    CHOICE: 'Eine von mehreren Optionen',
    NUMBER: 'Eine Menge oder ein Sitzplatz',
    DATE: 'Ein Tag',
    FILE: 'Ein Scan oder ein Dokument',
  },
  action: {
    edit: 'Bearbeiten',
    archive: 'Archivieren',
    restore: 'Wiederherstellen',
    delete: 'Löschen',
    deleteForGood: 'Endgültig löschen',
    cancel: 'Abbrechen',
    save: 'Speichern',
    add: 'Feld hinzufügen',
    done: 'Fertig',
    clear: 'Leeren',
    privacy: 'Datenschutz-Einstellungen',
  },
  review: {
    hint: 'Prüfe die internen Felder auf sensible Daten',
    text: 'Enthält eines dieser Felder Gesundheitsangaben oder andere sensible Daten? Bearbeite es und setze den Haken bei „Enthält sensible Daten“.',
    done: 'Geprüft',
  },
  form: {
    newTitle: 'Neues internes Feld',
    editTitle: 'Internes Feld bearbeiten',
    name: 'Name',
    nameRequired: 'Gib dem Feld einen Namen',
    type: 'Was möchtest du eintragen?',
    typeLocked:
      'Lässt sich nicht mehr ändern, weil schon etwas eingetragen ist.',
    options: 'Optionen',
    option: 'Option {number}',
    optionRequired: 'Gib einen Text ein oder entferne die Option',
    optionUsed: 'Wird verwendet und lässt sich nur umbenennen',
    addOption: 'Option hinzufügen',
    removeOption: 'Option entfernen',
    sensitive: 'Enthält sensible Daten',
    sensitiveHint: 'Gesundheit, Allergien, Behinderung oder Religion',
    category: 'Welche Art?',
    categoryRequired: 'Wähle aus, worum es geht',
    consequence:
      'Erscheint nie in E-Mails. Wird zusammen mit anderen sensiblen Daten gelöscht.',
    textHint:
      'Trage hier keine Gesundheitsangaben ein, ohne diesen Haken zu setzen.',
    undeclared:
      'Die Datenschutzinformationen nennen das noch nicht. Ergänze sie, bevor dein Team das Feld nutzt.',
    undeclaredExisting:
      'Bereits Angemeldete sehen die Änderung nicht. Informiere sie gesondert, zum Beispiel per Nachricht.',
    advanced: 'Erweiterte Optionen',
    key: 'Name in Ausdrücken und E-Mails',
    copy: 'Kopieren',
    copied: 'Kopiert',
  },
  untag: {
    title: 'Nicht mehr sensibel?',
    message:
      'Bereits Eingetragenes verliert seinen Schutz: Es kann in E-Mails erscheinen und wird nicht mit den sensiblen Daten gelöscht.',
    ok: 'Schutz entfernen',
  },
  archive: {
    title: '„{name}“ archivieren?',
    lists:
      'Es verschwindet aus einer Liste: {lists}. | Es verschwindet aus {count} Listen: {lists}.',
    kept: 'Was dein Team zu einer Person eingetragen hat, bleibt erhalten. | Was dein Team zu {count} Personen eingetragen hat, bleibt erhalten.',
  },
  remove: {
    title: '„{name}“ löschen?',
    lists:
      'Eine Liste verliert die Spalte: {lists}. | {count} Listen verlieren die Spalte: {lists}.',
    values:
      'Was dein Team zu einer Person eingetragen hat, wird gelöscht. | Was dein Team zu {count} Personen eingetragen hat, wird gelöscht.',
    undo: 'Das lässt sich nicht rückgängig machen.',
  },
};
