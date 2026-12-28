import {
  type AuditEntityView,
  useSettingsLink,
} from '@/composables/audit/auditEntityView';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { useInternalFieldStore } from '@/stores/internal-field-store';

export function useInternalFieldAuditView(): AuditEntityView {
  const store = useInternalFieldStore();
  const { to } = useObjectTranslation();

  return {
    icon: 'fact_check',
    open: useSettingsLink('management.event.settings.internal-fields'),
    load: (eventId) => Promise.resolve(store.fetchData(eventId)),

    // Its label while it exists; the context names the key of a deleted one.
    subject(entry) {
      const field = store.data?.find(({ id }) => id === entry.entityId);

      return field ? to(field.label) : undefined;
    },
  };
}
