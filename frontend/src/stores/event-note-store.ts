import { defineStore } from 'pinia';
import { useAPIService } from '@/services/APIService';
import { useCollection, useRouteKey } from '@/composables/resource';
import { removeById, replaceById, upsertById } from '@/utils/collection';
import type {
  EventNote,
  EventNoteCreateData,
  EventNoteUpdateData,
} from '@inscriva/common/entities';

export const useEventNoteStore = defineStore('eventNote', () => {
  const api = useAPIService();
  const notes = useCollection<EventNote>({
    name: 'note',
    key: useRouteKey('eventId'),
    fetch: (eventId) => api.fetchEventNotes(eventId),
    realtime: {
      resource: 'note',
      fetchOne: (eventId, id) => api.fetchEventNote(eventId, id),
    },
  });

  function fetchData(eventId?: string) {
    return notes.load(eventId);
  }

  function createData(data: EventNoteCreateData): Promise<EventNote> {
    return notes.mutate(
      'create',
      (eventId) => api.createEventNote(eventId, data),
      { apply: upsertById },
    );
  }

  async function updateData(
    noteId: string,
    data: EventNoteUpdateData,
  ): Promise<void> {
    await notes.mutate(
      'update',
      (eventId) => api.updateEventNote(eventId, noteId, data),
      { apply: replaceById },
    );
  }

  async function deleteData(noteId: string): Promise<void> {
    await notes.mutate(
      'delete',
      (eventId) => api.deleteEventNote(eventId, noteId),
      { apply: (list) => removeById(list, noteId) },
    );
  }

  return {
    data: notes.data,
    isLoading: notes.isLoading,
    error: notes.error,
    reset: notes.reset,
    fetchData,
    createData,
    updateData,
    deleteData,
  };
});
