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
      archive: 'Zarchiwizuj wydarzenie',
      unarchive: 'Przywróć z archiwum',
    },
    confirm: {
      title: 'Zarchiwizować to wydarzenie?',
      message:
        'Archiwizacja ukrywa je na liście wydarzeń wszystkich zarządzających. Wydarzenie i zapisy działają dalej.',
      reason: {
        ongoing: 'To wydarzenie właśnie trwa.',
        upcoming: 'To wydarzenie jeszcze się nie rozpoczęło.',
        registrationOpen: 'Zapisy na to wydarzenie są nadal otwarte.',
      },
    },
    notification: {
      archived: 'Wydarzenie zarchiwizowane',
      unarchived: 'Wydarzenie przywrócone z archiwum',
      undo: 'Cofnij',
    },
  },

  service: {
    featurePaused:
      'Ta funkcja jest tymczasowo wstrzymana dla wszystkich w @:app_name. Spróbuj ponownie później.',
    passwordTooCommon:
      'To hasło jest jednym z najczęściej używanych i łatwo je odgadnąć. Wybierz inne.',
    internal: 'Błąd wewnętrzny',
    invalidParams: 'Nieprawidłowe parametry.',
    notLoaded: 'Dane nie zostały jeszcze załadowane. Spróbuj ponownie.',
    unavailable: 'Usługa tymczasowo niedostępna. Spróbuj ponownie później.',
    unknown: 'Usługa tymczasowo niedostępna.',
  },
};
