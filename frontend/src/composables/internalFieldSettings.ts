import {
  SETTING_KEYS,
  type InternalFieldSettings,
} from '@inscriva/common/settings';
import { useEventSettings } from '@/composables/eventSettings';

export function useInternalFieldSettings() {
  return useEventSettings<InternalFieldSettings>(SETTING_KEYS.INTERNAL_FIELDS, {
    sensitivityReviewPending: false,
  });
}
