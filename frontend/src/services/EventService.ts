import type {
  Event,
  EventDetails,
  EventCreateData,
  EventUpdateData,
  EventQuery,
  CursorPaginated,
} from '@inscriva/common/entities';
import { api } from '@/services/api';
import { extendAxiosConfig } from '@/services/AuthService';

export function useEventService() {
  /** The public directory: listed events only. */
  async function fetchEventsPaginated(
    query?: EventQuery,
  ): Promise<CursorPaginated<Event>> {
    const response = await api.get('events/', {
      params: query,
    });

    return {
      data: response?.data?.data ?? [],
      meta: response?.data?.meta,
    };
  }

  /** The events the user manages, unlisted ones included. */
  async function fetchAssignedEvents(): Promise<Event[]> {
    const response = await api.get('profile/events/');

    return response?.data?.data;
  }

  /** Every event. Administrators only. */
  async function fetchAllEventsPaginated(
    query?: EventQuery,
  ): Promise<CursorPaginated<Event>> {
    const response = await api.get('admin/events/', {
      params: query,
    });

    return {
      data: response?.data?.data ?? [],
      meta: response?.data?.meta,
    };
  }

  async function fetchEvent(
    id: string,
    config?: { skipAuthenticationHandler: boolean },
  ): Promise<EventDetails> {
    const response = await api.get(
      `events/${id}/`,
      extendAxiosConfig({
        _skipAuthenticationHandler: config?.skipAuthenticationHandler,
      }),
    );

    return response?.data?.data;
  }

  async function createEvent(data: EventCreateData): Promise<EventDetails> {
    const response = await api.post('events/', data);

    return response.data?.data;
  }

  async function updateEvent(
    id: string,
    data: EventUpdateData,
  ): Promise<EventDetails> {
    const response = await api.patch(`events/${id}/`, data);

    return response?.data?.data;
  }

  async function deleteEvent(id: string): Promise<void> {
    await api.delete(`events/${id}/`);
  }

  return {
    fetchEventsPaginated,
    fetchAssignedEvents,
    fetchAllEventsPaginated,
    fetchEvent,
    createEvent,
    updateEvent,
    deleteEvent,
  };
}
