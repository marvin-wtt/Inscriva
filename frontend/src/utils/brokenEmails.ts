import type { EventDetails, MessageTemplate } from '@inscriva/common/entities';
import { MessageTemplateReferenceChecker } from '@inscriva/common/message-template';
import { automatedEmailsOf } from '@/utils/messageTemplates';

type Form = EventDetails['form'];
type EmailEvent = Pick<EventDetails, 'form' | 'countries' | 'confirmationMode'>;

const checkers = new WeakMap<Form, MessageTemplateReferenceChecker>();

/** The checker for a form, which is read only once: saving one replaces it. */
export function templateCheckerOf(form: Form): MessageTemplateReferenceChecker {
  let checker = checkers.get(form);
  if (!checker) {
    checker = new MessageTemplateReferenceChecker(form);
    checkers.set(form, checker);
  }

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

/** The automated emails being sent that no longer match the form. */
export function brokenEmails(
  templates: MessageTemplate[],
  event: EmailEvent,
): MessageTemplate[] {
  return templates.filter(
    (template) =>
      isSent(template, event) &&
      templateCheckerOf(event.form).check(template).length > 0,
  );
}
