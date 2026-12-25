// This is just an example,
// so you can safely delete all default props below
import stores from './stores';
import audit from './audit';
import privacy from './privacy';
import messageTemplates from './messageTemplates';
import tableTemplates from './tableTemplates';
import internalFields from './internalFields';
import tasks from './tasks';
import finance from './finance';

export default {
  //app_name: '',

  stores,
  audit,
  privacy,
  messageTemplates,
  tableTemplates,
  internalFields,
  tasks,
  finance,
  eventArchive: {
    action: {
      archive: 'Veranstaltung archivieren',
      unarchive: 'Aus dem Archiv wiederherstellen',
    },
    confirm: {
      title: 'Veranstaltung archivieren?',
      message:
        'Archivieren blendet sie für alle Verwaltenden aus der Veranstaltungsliste aus. Die Veranstaltung und ihre Anmeldung funktionieren weiter.',
      reason: {
        ongoing: 'Diese Veranstaltung läuft gerade.',
        upcoming: 'Diese Veranstaltung hat noch nicht begonnen.',
        registrationOpen:
          'Die Anmeldung für diese Veranstaltung ist noch geöffnet.',
      },
    },
    notification: {
      archived: 'Veranstaltung archiviert',
      unarchived: 'Veranstaltung aus dem Archiv wiederhergestellt',
      undo: 'Rückgängig',
    },
  },

  service: {
    featurePaused:
      '@:app_name hat das vorübergehend für alle pausiert. Bitte versuche es später erneut.',
    passwordTooCommon:
      'Dieses Passwort gehört zu den am häufigsten verwendeten und ist leicht zu erraten. Wähle ein anderes.',
    internal: 'Interner Fehler',
    invalidParams: 'Ungültige(r) Parameter.',
    notLoaded: 'Die Daten sind noch nicht geladen. Bitte versuche es erneut.',
    unavailable:
      'Dienst vorübergehend nicht verfügbar. Bitte versuche es später erneut.',
    unknown: 'Dienst vorübergehend nicht verfügbar.',
  },
};
