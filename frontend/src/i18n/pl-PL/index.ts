import stores from './stores';
import audit from './audit';
import privacy from './privacy';
import tableTemplates from './tableTemplates';
import tasks from './tasks';
import finance from './finance';

export default {
  //app_name: '',

  stores,
  audit,
  privacy,
  tableTemplates,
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
    passwordTooCommon:
      'To hasło jest jednym z najczęściej używanych i łatwo je odgadnąć. Wybierz inne.',
    internal: 'Błąd wewnętrzny',
    invalidParams: 'Nieprawidłowe parametry.',
    notLoaded: 'Dane nie zostały jeszcze załadowane. Spróbuj ponownie.',
    unavailable: 'Usługa tymczasowo niedostępna. Spróbuj ponownie później.',
    unknown: 'Usługa tymczasowo niedostępna.',
  },

  country: {
    de: 'Niemcy',
    fr: 'Francja',
    gb: 'Wielka Brytania',
    us: 'USA',
    pl: 'Polska',
    cz: 'Czechy',
  },
};
