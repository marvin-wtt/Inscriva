import { computed, watch } from 'vue';
import type { MessageTemplate } from '@inscriva/common/entities';
import { useInternalFields } from '@/composables/internalFields';
import { usePermissions } from '@/composables/permissions';
import { useResource, useRouteKey } from '@/composables/resource';
import { useAPIService } from '@/services/APIService';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { brokenEmails } from '@/utils/brokenEmails';

/**
 * The open event's broken automated emails, loaded once the user is known to
 * see them; undefined until then, or if they can't be loaded.
 */
export function useBrokenEmails() {
  const api = useAPIService();
  const eventDetailsStore = useEventDetailsStore();
  const { can } = usePermissions();
  const internalFields = useInternalFields();
  const { data, isLoading, load } = useResource<MessageTemplate[]>({
    key: useRouteKey('eventId'),
    fetch: (eventId) => api.fetchMessageTemplates(eventId),
  });

  watch(
    () => can('event.message_templates.view'),
    (allowed) => {
      if (allowed) {
        void load();
      }
    },
    { immediate: true },
  );

  const emails = computed<MessageTemplate[] | undefined>(() => {
    const event = eventDetailsStore.data;

    return event && data.value && internalFields.value
      ? brokenEmails(data.value, event, internalFields.value)
      : undefined;
  });

  return { emails, isLoading };
}
