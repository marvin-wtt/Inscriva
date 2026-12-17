import { defineStore } from 'pinia';
import { useAPIService } from '@/services/APIService';
import { useCollection } from '@/composables/resource';
import { removeById } from '@/utils/collection';
import type { UserSession } from '@inscriva/common/entities';

// The signed-in devices of the current user
export const useSessionStore = defineStore('session', () => {
  const api = useAPIService();
  const sessions = useCollection<UserSession>({
    name: 'session',
    fetch: () => api.fetchSessions(),
  });

  function fetchData() {
    return sessions.load();
  }

  async function signOut(sessionId: string): Promise<void> {
    await sessions.mutate('delete', () => api.deleteSession(sessionId), {
      apply: (list) => removeById(list, sessionId),
    });
  }

  async function signOutOthers(): Promise<void> {
    await sessions.mutate('delete-others', () => api.deleteOtherSessions(), {
      apply: (list) => list.filter((session) => session.current),
    });
  }

  return {
    data: sessions.data,
    isLoading: sessions.isLoading,
    error: sessions.error,
    fetchData,
    signOut,
    signOutOthers,
  };
});
