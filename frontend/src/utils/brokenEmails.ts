import type {
  EventDetails,
  InternalField,
  MessageTemplate,
} from '@inscriva/common/entities';
import { MessageTemplateReferenceChecker } from '@inscriva/common/message-template';
import { automatedEmailsOf } from '@/utils/messageTemplates';

type Form = EventDetails['form'];
type EmailEvent = Pick<EventDetails, 'form' | 'countries' | 'confirmationMode'>;

const checkers = new WeakMap<
  Form,
  { fields: InternalField[]; checker: MessageTemplateReferenceChecker }
>();

/**
 * The checker for a form and the event's internal fields, which are read only
 * once: a change replaces them.
 */
export function templateCheckerOf(
  form: Form,
  fields: InternalField[],
): MessageTemplateReferenceChecker {
  const cached = checkers.get(form);
  if (cached?.fields === fields) {
    return cached.checker;
  }

  const checker = new MessageTemplateReferenceChecker(form, fields);
  checkers.set(form, { fields, checker });

  return checker;
}

/**
 * Whether the event sends the template, as it is set up now. One without a
 * group is from before events had them: the emails page doesn't list it.
 */
export function isSent(template: MessageTemplate, event: EmailEvent): boolean {
  return (
    !template.paused &&
    template.group !== null &&
    event.countries.includes(template.group) &&
    automatedEmailsOf(event).some(({ trigger }) => trigger === template.trigger)
  );
}

/** The automated emails being sent that no longer match the form or the fields. */
export function brokenEmails(
  templates: MessageTemplate[],
  event: EmailEvent,
  internalFields: InternalField[],
): MessageTemplate[] {
  return templates.filter(
    (template) =>
      isSent(template, event) &&
      templateCheckerOf(event.form, internalFields).check(template).length > 0,
  );
}
