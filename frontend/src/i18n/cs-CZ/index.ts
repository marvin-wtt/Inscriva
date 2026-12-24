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
      archive: 'Archivovat akci',
      unarchive: 'Obnovit z archivu',
    },
    confirm: {
      title: 'Archivovat tuto akci?',
      message:
        'Archivace ji skryje ze seznamu akcí všem správcům. Akce i registrace fungují dál.',
      reason: {
        ongoing: 'Tato akce právě probíhá.',
        upcoming: 'Tato akce ještě nezačala.',
        registrationOpen: 'Registrace na tuto akci je stále otevřená.',
      },
    },
    notification: {
      archived: 'Akce archivována',
      unarchived: 'Akce obnovena z archivu',
      undo: 'Zpět',
    },
  },

  service: {
    featurePaused:
      'Tato funkce je na @:app_name dočasně pozastavena pro všechny. Zkuste to prosím později.',
    passwordTooCommon:
      'Toto heslo patří k nejčastěji používaným a dá se snadno uhodnout. Zvolte jiné.',
    internal: 'Interní chyba',
    invalidParams: 'Neplatné parametry.',
    notLoaded: 'Data ještě nejsou načtena. Zkuste to prosím znovu.',
    unavailable: 'Služba je dočasně nedostupná. Zkuste to prosím později.',
    unknown: 'Služba je dočasně nedostupná.',
  },
};
