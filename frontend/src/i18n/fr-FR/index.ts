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
      archive: 'Archiver l’événement',
      unarchive: 'Restaurer depuis les archives',
    },
    confirm: {
      title: 'Archiver cet événement ?',
      message:
        'L’archivage le masque de la liste des événements pour tous les gestionnaires. L’événement et ses inscriptions continuent de fonctionner.',
      reason: {
        ongoing: 'Cet événement est en cours.',
        upcoming: 'Cet événement n’a pas encore commencé.',
        registrationOpen:
          'Les inscriptions à cet événement sont encore ouvertes.',
      },
    },
    notification: {
      archived: 'Événement archivé',
      unarchived: 'Événement restauré depuis les archives',
      undo: 'Annuler',
    },
  },

  service: {
    featurePaused:
      '@:app_name a suspendu cette fonction pour tout le monde pour le moment. Veuillez réessayer plus tard.',
    passwordTooCommon:
      'Ce mot de passe fait partie des plus utilisés et se devine facilement. Choisissez-en un autre.',
    internal: 'Erreur interne',
    invalidParams: 'Paramètre(s) invalide(s).',
    notLoaded: 'Les données ne sont pas encore chargées. Veuillez réessayer.',
    unavailable:
      'Service temporairement indisponible. Veuillez réessayer plus tard.',
    unknown: 'Service temporairement indisponible.',
  },
};
