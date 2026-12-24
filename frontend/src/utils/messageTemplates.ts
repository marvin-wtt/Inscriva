import type { EventDetails, MessageTemplate } from '@inscriva/common/entities';

interface AutomatedEmail {
  trigger: string;
  icon: string;
  /** Sent only while the team confirms registrations by hand. */
  manualConfirmation?: true;
}

/** The emails an event sends by itself, in the order they come up. */
const AUTOMATED_EMAILS: readonly AutomatedEmail[] = [
  {
    trigger: 'registration_submitted',
    icon: 'o_assignment_turned_in',
    manualConfirmation: true,
  },
  { trigger: 'registration_confirmed', icon: 'check_circle' },
  { trigger: 'registration_waitlisted', icon: 'hourglass_empty' },
  { trigger: 'registration_waitlist_accepted', icon: 'verified_user' },
  { trigger: 'registration_updated', icon: 'edit' },
  { trigger: 'registration_canceled', icon: 'cancel' },
  { trigger: 'payment_requested', icon: 'request_quote' },
  { trigger: 'payment_reminder', icon: 'notifications_active' },
  { trigger: 'payment_received', icon: 'o_payments' },
];

/** The automated emails the event sends, as it is set up now. */
export function automatedEmailsOf(
  event: Pick<EventDetails, 'confirmationMode'>,
): AutomatedEmail[] {
  return AUTOMATED_EMAILS.filter(
    ({ manualConfirmation }) =>
      !manualConfirmation || event.confirmationMode === 'MANUAL',
  );
}

/**
 * Whether a registration of `group` gets a mail for `trigger`. Unknown
 * templates (`null`) count as yes: otherwise a dialog hides the "send email"
 * choice and the backend sends one without asking.
 */
export function hasTemplateForTrigger(
  templates: MessageTemplate[] | null,
  trigger: string,
  group: string | null,
): boolean {
  if (templates === null) {
    return true;
  }

  return templates
    .filter((template) => template.trigger === trigger && !template.paused)
    .some(
      (template) =>
        group === null || template.group === null || template.group === group,
    );
}
