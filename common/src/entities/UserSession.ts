/** A signed-in browser or client of the current user. */
export interface UserSession {
  id: string;
  /** As the browser sent it when signing in; null when it sent none. */
  userAgent: string | null;
  remember: boolean;
  startedAt: string;
  lastUsedAt: string;
  /** The session making this request. */
  current: boolean;
}
