import type { EventDetails, MessageTemplate } from '@inscriva/common/entities';
import { MessageTemplateReferenceChecker } from '@inscriva/common/message-template';

type EmailEvent = Pick<EventDetails, 'form' | 'countries' | 'confirmationMode'>;

/** Whether the event ever sends the template, as it is set up now. */
function isSent(template: MessageTemplate, event: EmailEvent): boolean {
  return (
    !template.paused &&
    (template.group === null || event.countries.includes(template.group)) &&
    // Without manual confirmation, the confirmation goes out right away.
    (event.confirmationMode === 'MANUAL' ||
      template.trigger !== 'registration_submitted')
  );
}

/** The automated emails being sent that refer to something the form lacks. */
export function brokenEmails(
  templates: MessageTemplate[],
  event: EmailEvent,
): MessageTemplate[] {
  const sent = templates.filter((template) => isSent(template, event));
  if (sent.length === 0) {
    return [];
  }

  const checker = new MessageTemplateReferenceChecker(event.form);
  return sent.filter((template) => checker.check(template).length > 0);
}
