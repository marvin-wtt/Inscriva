import { computed, ref, toValue, type MaybeRefOrGetter } from 'vue';
import type { EventDetails, InternalField } from '@inscriva/common/entities';
import { isSpecialCategory } from '@inscriva/common/form';
import { isRetentionPurged } from '@inscriva/common/privacy';
import { useRegistrationsStore } from '@/stores/registration-store';
import { usePermissions } from '@/composables/permissions';

type PurgeState = Pick<
  EventDetails,
  | 'sensitiveDataPurgedAt'
  | 'sensitiveDataClearedAt'
  | 'registrationDataPurgedAt'
>;

/** One internal value of one registration: who may write it, and writing it. */
export function useInternalFieldValue(
  input: MaybeRefOrGetter<{
    registrationId: string;
    /** None: the column's field is gone, so there is nothing to write to. */
    field: InternalField | undefined;
    event: PurgeState;
  }>,
) {
  const registrationsStore = useRegistrationsStore();
  const { can } = usePermissions();

  const saving = ref<boolean>(false);

  const editable = computed<boolean>(() => {
    const { field, event } = toValue(input);

    return (
      can('event.registrations.edit') &&
      !!field &&
      !field.archivedAt &&
      // Refused by the server once the sensitive data was deleted.
      !(isSpecialCategory(field.privacyCategory) && isRetentionPurged(event))
    );
  });

  /**
   * Saves the value, null clearing it, and resolves to whether it did. A
   * failure is reported by the store; success shows in place.
   */
  async function save(value: unknown): Promise<boolean> {
    const { field, registrationId } = toValue(input);
    if (!field) {
      return false;
    }

    saving.value = true;
    try {
      // Only this field: the row may be out of date for the others.
      await registrationsStore.updateInternalValues(
        registrationId,
        field.type === 'FILE'
          ? { customFiles: { [field.key]: value as string | null } }
          : { customData: { [field.key]: value } },
      );
      return true;
    } catch {
      return false;
    } finally {
      saving.value = false;
    }
  }

  return { editable, saving, save };
}
