import event from './event';
import registration from './registration';
import template from './template';
import eventManager from './event-manager';
import eventFiles from './event-files';
import eventRetention from './event-retention';
import auth from './auth';
import passkey from './passkey';
import profile from './profile';
import programPlanner from './program-planner';
import programPublishedDay from './program-published-day';
import queue from './queue';
import featurePause from './feature-pause';
import newsletter from './newsletter';
import newsletterSubscriber from './newsletter-subscriber';
import newsletterMessage from './newsletter-message';
import newsletterManager from './newsletter-manager';
import internalField from './internal-field';
import task from './task';
import note from './note';
import chore from './chore';
import choreAssignment from './chore-assignment';
import room from './room';
import roommatePreference from './roommate-preference';
import organization from './organization';
import organizationMember from './organization-member';
import organizationEvents from './organization-events';
import organizationNewsletters from './organization-newsletters';
import translation from './translation';
import session from './session';
import setting from './setting';
import user from './user';
import finance from './finance';

export default {
  event,
  registration,
  template,
  eventManager,
  eventFiles,
  eventRetention,
  auth,
  passkey,
  profile,
  programPlanner,
  programPublishedDay,
  queue,
  featurePause,
  newsletter,
  newsletterSubscriber,
  newsletterMessage,
  newsletterManager,
  internalField,
  task,
  note,
  chore,
  choreAssignment,
  room,
  roommatePreference,
  organization,
  organizationMember,
  organizationEvents,
  organizationNewsletters,
  translation,
  session,
  setting,
  user,
  ...finance,
};
