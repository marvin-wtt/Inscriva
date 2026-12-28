// Its own entry point: it brings the template parser, which the public form
// must not load.
export {
  MessageTemplateReferenceChecker,
  type MessageInternalField,
  type MessageTemplateIssue,
} from './messageTemplateReferences.js';
export { isRenderableTemplate } from './templateReader.js';
