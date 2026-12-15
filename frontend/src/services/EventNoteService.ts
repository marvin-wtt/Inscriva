import type {
  EventNote,
  EventNoteCreateData,
  EventNoteUpdateData,
} from '@inscriva/common/entities';
import { api } from '@/services/api';

export function useEventNoteService() {
  async function fetchEventNotes(eventId: string): Promise<EventNote[]> {
    const response = await api.get(`events/${eventId}/notes/`);

    return response?.data?.data;
  }

  async function fetchEventNote(
    eventId: string,
    noteId: string,
  ): Promise<EventNote> {
    const response = await api.get(`events/${eventId}/notes/${noteId}/`);

    return response?.data?.data;
  }

  async function createEventNote(
    eventId: string,
    data: EventNoteCreateData,
  ): Promise<EventNote> {
    const response = await api.post(`events/${eventId}/notes/`, data);

    return response?.data?.data;
  }

  async function updateEventNote(
    eventId: string,
    noteId: string,
    data: EventNoteUpdateData,
  ): Promise<EventNote> {
    const response = await api.patch(
      `events/${eventId}/notes/${noteId}/`,
      data,
    );

    return response?.data?.data;
  }

  async function deleteEventNote(
    eventId: string,
    noteId: string,
  ): Promise<void> {
    await api.delete(`events/${eventId}/notes/${noteId}/`);
  }

  return {
    fetchEventNotes,
    fetchEventNote,
    createEventNote,
    updateEventNote,
    deleteEventNote,
  };
}
