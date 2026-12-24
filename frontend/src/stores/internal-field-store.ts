import { defineStore } from 'pinia';
import type {
  InternalField,
  InternalFieldCreateData,
  InternalFieldUpdateData,
} from '@inscriva/common/entities';
import { useAPIService } from '@/services/APIService';
import { useCollection, useRouteKey } from '@/composables/resource';
import { removeById, replaceById, upsertById } from '@/utils/collection';

// Changes show in place (rows and columns appear or vanish), so writes only
// report failures.
export const useInternalFieldStore = defineStore('internalFields', () => {
  const api = useAPIService();
  const fields = useCollection<InternalField>({
    name: 'internalField',
    key: useRouteKey('eventId'),
    fetch: (eventId) => api.fetchInternalFields(eventId),
    realtime: { resource: 'internal_field' },
  });

  function fetchData(eventId?: string) {
    return fields.load(eventId);
  }

  function createEntry(data: InternalFieldCreateData): Promise<InternalField> {
    return fields.mutate(
      'create',
      (eventId) => api.createInternalField(eventId, data),
      { apply: upsertById },
    );
  }

  function updateEntry(
    id: string,
    data: InternalFieldUpdateData,
  ): Promise<InternalField> {
    return fields.mutate(
      'update',
      (eventId) => api.updateInternalField(eventId, id, data),
      { apply: replaceById },
    );
  }

  async function deleteEntry(id: string): Promise<void> {
    await fields.mutate(
      'delete',
      (eventId) => api.deleteInternalField(eventId, id),
      { apply: (list) => removeById(list, id) },
    );
  }

  return {
    data: fields.data,
    isLoading: fields.isLoading,
    error: fields.error,
    reset: fields.reset,
    fetchData,
    createEntry,
    updateEntry,
    deleteEntry,
  };
});
