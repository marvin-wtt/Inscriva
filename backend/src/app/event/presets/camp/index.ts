import form from './form.js';
import tableTemplates from './tableTemplates.js';
import internalFields from './internalFields.js';
import messageTemplates from './messageTemplates.js';
import type { EventPreset } from '../types.js';

export default {
  form,
  tableTemplates,
  internalFields,
  messageTemplates,
  themes: {},
} satisfies EventPreset;
