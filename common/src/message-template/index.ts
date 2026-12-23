// Its own entry point: it brings the template parser, which the public form
// must not load.
export {
  MessageTemplateReferenceChecker,
  isRenderableTemplate,
  type MessageTemplateIssue,
} from './messageTemplateReferences.js';
