import { SETTING_KEYS, type TableSettings } from '@inscriva/common/settings';
import { useEventSettings } from '@/composables/eventSettings';

/**
 * The event's table settings, shared by its team. Each call is its own
 * instance and misses writes made through another in the same tab (echo
 * suppression), so write through one only: the registrations table's.
 */
export function useTableSettings() {
  return useEventSettings<TableSettings>(SETTING_KEYS.TABLES, {
    showPlainTemplate: false,
  });
}
