import { computed } from 'vue';
import { defineStore, storeToRefs } from 'pinia';
import {
  SETTING_KEYS,
  type InternalFieldSettings,
} from '@inscriva/common/settings';
import { useEventSettings } from '@/composables/eventSettings';
import { usePermissions } from '@/composables/permissions';
import { useInternalFieldStore } from '@/stores/internal-field-store';

/**
 * The one-time check of taken-over fields for sensitive information. A store,
 * as the notices leading to it and the page completing it must share one
 * instance of the setting: a second one misses this tab's own writes.
 */
export const useInternalFieldReviewStore = defineStore(
  'internalFieldReview',
  () => {
    const { can } = usePermissions();
    const { data: fields } = storeToRefs(useInternalFieldStore());
    const { settings } = useEventSettings<InternalFieldSettings>(
      SETTING_KEYS.INTERNAL_FIELDS,
      { sensitivityReviewPending: false },
    );

    /** The fields to look through. */
    const pendingCount = computed<number>(() =>
      settings.sensitivityReviewPending && can('event.edit')
        ? (fields.value ?? []).filter((field) => !field.archivedAt).length
        : 0,
    );
    const isPending = computed<boolean>(() => pendingCount.value > 0);

    function complete() {
      settings.sensitivityReviewPending = false;
    }

    return { isPending, pendingCount, complete };
  },
);
