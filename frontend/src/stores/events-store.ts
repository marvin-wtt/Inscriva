import { defineStore } from 'pinia';
import type {
  Event,
  EventCreateData,
  EventUpdateData,
} from '@inscriva/common/entities';
import { useAPIService } from '@/services/APIService';
import { useAction } from '@/composables/action';
import { useEventBus } from '@/composables/bus';
import { useProfileStore } from '@/stores/profile-store';

/** Writes to events by id; the lists holding them follow through the bus. */
export const useEventsStore = defineStore('events', () => {
  const api = useAPIService();
  const bus = useEventBus();
  const profileStore = useProfileStore();
  const { run } = useAction('event');

  async function createEntry(createData: EventCreateData): Promise<Event> {
    const event = await run('create', () => api.createEvent(createData), {
      feedback: 'progress',
    });
    // The creator's role on it only arrives with the profile; resolving first
    // would open the event before its permissions exist.
    await profileStore.fetchProfile();
    bus.emit('create', event);
    return event;
  }

  async function updateEntry(
    id: string,
    updateData: EventUpdateData,
  ): Promise<Event> {
    const event = await run('update', () => api.updateEvent(id, updateData), {
      feedback: 'progress',
    });
    bus.emit('update', event);
    return event;
  }

  // Only failures toast — the caller confirms with its own undo toast.
  async function setArchived(id: string, archived: boolean): Promise<Event> {
    const event = await run('update', () => api.updateEvent(id, { archived }));
    bus.emit('update', event);
    return event;
  }

  async function deleteEntry(id: string): Promise<void> {
    await run('delete', () => api.deleteEvent(id), { feedback: 'progress' });
    bus.emit('delete', id);
    // Drops the event's role and any administrator access from the profile.
    await profileStore.fetchProfile();
  }

  return {
    createEntry,
    updateEntry,
    setArchived,
    deleteEntry,
  };
});
