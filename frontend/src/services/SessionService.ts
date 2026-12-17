import type { UserSession } from '@inscriva/common/entities';
import { api } from '@/services/api';

export function useSessionService() {
  async function fetchSessions(): Promise<UserSession[]> {
    const response = await api.get('sessions');

    return response?.data?.data;
  }

  async function deleteSession(sessionId: string): Promise<void> {
    await api.delete(`sessions/${sessionId}`);
  }

  // Every session except the one making the request
  async function deleteOtherSessions(): Promise<void> {
    await api.delete('sessions');
  }

  return {
    fetchSessions,
    deleteSession,
    deleteOtherSessions,
  };
}
