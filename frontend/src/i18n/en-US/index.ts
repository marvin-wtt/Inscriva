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
  app_name: 'Inscriva',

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
      archive: 'Archive event',
      unarchive: 'Restore from archive',
    },
    confirm: {
      title: 'Archive this event?',
      message:
        'Archiving hides it from the event list of every manager. The event and its registration keep working.',
      reason: {
        ongoing: 'This event is running right now.',
        upcoming: 'This event has not started yet.',
        registrationOpen: 'Registration for this event is still open.',
      },
    },
    notification: {
      archived: 'Event archived',
      unarchived: 'Event restored from the archive',
      undo: 'Undo',
    },
  },

  service: {
    featurePaused:
      '@:app_name has paused this for everyone for now. Please try again later.',
    passwordTooCommon:
      'This password is one of the most commonly used and easy to guess. Choose another one.',
    internal: 'Internal error',
    invalidParams: 'Invalid parameter(s).',
    notLoaded: 'The data is not loaded yet. Please try again.',
    unavailable: 'Service temporarily unavailable. Please try again later.',
    unknown: 'Service temporary not available.',
  },
};
