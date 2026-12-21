import { useQuasar } from 'quasar';
import { storeToRefs } from 'pinia';
import type {
  EventDetails,
  MessageTemplate,
  Registration,
  RegistrationUpdateData,
  RegistrationUpdateQuery,
} from '@inscriva/common/entities';
import { isParticipant } from '@inscriva/common/domain/registration';
import { forGroup } from '@inscriva/common/utils';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { useRegistrationsStore } from '@/stores/registration-store';
import { useMessageTemplateService } from '@/services/MessageTemplateService';
import { hasTemplateForTrigger } from '@/utils/messageTemplates';
import RegistrationAcceptDialog from '@/components/event/table/dialogs/RegistrationAcceptDialog.vue';
import RegistrationReviewDialog from '@/components/event/table/dialogs/RegistrationReviewDialog.vue';

/**
 * Places the team can still accept in the registration's group: the limit
 * minus the participants accepted. Every registration holds a place, so free
 * places can't tell. Null for staff, who never take one.
 */
export function placesLeftToAccept(
  event: Pick<EventDetails, 'maxParticipants'>,
  registrations: readonly Registration[],
  registration: Registration,
): number | null {
  if (!isParticipant(registration.computedData.role)) {
    return null;
  }
  const limit = forGroup(event.maxParticipants, registration.group);
  if (limit === undefined) {
    return null;
  }
  const perGroup = typeof event.maxParticipants !== 'number';
  const accepted = registrations.filter(
    (other) =>
      other.status === 'ACCEPTED' &&
      isParticipant(other.computedData.role) &&
      (!perGroup || other.group === registration.group),
  ).length;

  return limit - accepted;
}

export interface ReviewDecision extends RegistrationUpdateQuery {
  status: 'ACCEPTED' | 'WAITLISTED';
  confirmProofMismatch?: boolean | undefined;
}

/** The team's decisions on a registration, each through its dialog. */
export function useRegistrationDecision() {
  const quasar = useQuasar();
  const eventStore = useEventDetailsStore();
  const registrationStore = useRegistrationsStore();
  const messageTemplateService = useMessageTemplateService();
  const { data: event } = storeToRefs(eventStore);
  const { data: registrations } = storeToRefs(registrationStore);

  let templatesFetch: Promise<MessageTemplate[]> | null = null;

  // `null` when the templates couldn't be loaded. Not cached, so the next
  // action retries.
  function ensureTemplates(): Promise<MessageTemplate[] | null> {
    const eventId = event.value?.id;
    if (!eventId) {
      return Promise.resolve(null);
    }

    templatesFetch ??= messageTemplateService.fetchMessageTemplates(eventId);

    return templatesFetch.catch(() => {
      templatesFetch = null;
      return null;
    });
  }

  async function hasTemplate(
    registration: Registration,
    trigger: string,
  ): Promise<boolean> {
    return hasTemplateForTrigger(
      await ensureTemplates(),
      trigger,
      registration.group ?? null,
    );
  }

  function placesLeft(registration: Registration): number | null {
    // Unknown until the list is loaded: none accepted would mislead.
    return event.value && registrations.value
      ? placesLeftToAccept(event.value, registrations.value, registration)
      : null;
  }

  /** A pending registration: accept it or put it on the waiting list. */
  async function review(registration: Registration): Promise<void> {
    const [acceptTemplate, waitlistTemplate] = await Promise.all([
      hasTemplate(registration, 'registration_confirmed'),
      hasTemplate(registration, 'registration_waitlisted'),
    ]);

    quasar
      .dialog({
        component: RegistrationReviewDialog,
        componentProps: {
          registration,
          eventId: event.value?.id,
          placesLeft: placesLeft(registration),
          hasTemplate: {
            ACCEPTED: acceptTemplate,
            WAITLISTED: waitlistTemplate,
          },
        },
      })
      .onOk(
        ({ status, confirmProofMismatch, suppressMessage }: ReviewDecision) => {
          const data: RegistrationUpdateData = { status };
          if (confirmProofMismatch) {
            data.confirmProofMismatch = true;
          }
          void registrationStore.updateData(registration.id, data, {
            suppressMessage,
          });
        },
      );
  }

  /** A waitlisted registration gets a place. */
  async function accept(registration: Registration): Promise<void> {
    quasar
      .dialog({
        component: RegistrationAcceptDialog,
        componentProps: {
          registration,
          hasTemplate: await hasTemplate(
            registration,
            'registration_waitlist_accepted',
          ),
          placesLeft: placesLeft(registration),
        },
      })
      .onOk((params: RegistrationUpdateQuery) => {
        void registrationStore.updateData(
          registration.id,
          { status: 'ACCEPTED' },
          params,
        );
      });
  }

  return { review, accept, hasTemplate };
}
