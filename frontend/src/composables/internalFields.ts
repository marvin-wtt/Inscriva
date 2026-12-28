import { computed, type ComputedRef } from 'vue';
import type { InternalField } from '@inscriva/common/entities';
import { useInternalFieldStore } from '@/stores/internal-field-store';
import { useEventDetailsStore } from '@/stores/event-details-store';

/**
 * The open event's internal fields, loaded if they aren't yet; undefined until
 * then, or if they can't be, so nobody reports a field as missing by mistake.
 */
export function useInternalFields(): ComputedRef<InternalField[] | undefined> {
  const store = useInternalFieldStore();
  const eventDetailsStore = useEventDetailsStore();
  // Failures show where the fields are managed; here they are a hint at most.
  Promise.resolve(store.fetchData(eventDetailsStore.data?.id)).catch(
    () => undefined,
  );

  return computed(() => store.data);
}
