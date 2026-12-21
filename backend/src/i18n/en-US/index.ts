import adminAccess from './adminAccess/index.js';
import auth from './auth/index.js';
import email from './email/index.js';
import feedback from './feedback/index.js';
import finance from './finance/index.js';
import legal from './legal/index.js';
import manager from './manager/index.js';
import newsletter from './newsletter/index.js';
import organization from './organization/index.js';
import programPublic from './programPublic/index.js';
import registration from './registration/index.js';
import retention from './retention/index.js';
import seo from './seo/index.js';
import task from './task/index.js';

export default {
  // Translation is the default namespace
  translation: {
    appName: 'Inscriva',
  },
  adminAccess,
  auth,
  email,
  feedback,
  finance,
  legal,
  manager,
  newsletter,
  organization,
  programPublic,
  registration,
  retention,
  seo,
  task,
};
