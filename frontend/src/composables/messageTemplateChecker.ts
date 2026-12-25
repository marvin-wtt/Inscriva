import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import type { EventDetails } from '@inscriva/common/entities';
import { useInternalFields } from '@/composables/internalFields';
import { templateCheckerOf } from '@/utils/brokenEmails';

/**
 * Checks emails against the form and the event's internal fields; undefined
 * until both are known.
 */
export function useMessageTemplateChecker(
  form: MaybeRefOrGetter<EventDetails['form'] | undefined>,
) {
  const internalFields = useInternalFields();

  return computed(() => {
    const value = toValue(form);

    return value && internalFields.value
      ? templateCheckerOf(value, internalFields.value)
      : undefined;
  });
}
