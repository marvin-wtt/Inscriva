import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { AxiosError, AxiosHeaders } from 'axios';
import { EventBus } from 'quasar';
import { useAuthStore } from '@/stores/auth-store';

const mocks = vi.hoisted(() => ({
  fetchSession: vi.fn(),
  logout: vi.fn(),
  notifyError: vi.fn(),
  push: vi.fn(),
  route: {
    meta: { auth: true },
    fullPath: '/events',
    name: 'events',
    query: {},
  },
  bus: undefined as EventBus | undefined,
}));

vi.mock('@/services/APIService', () => ({
  useAPIService: () => ({
    fetchSession: mocks.fetchSession,
    logout: mocks.logout,
    setOnUnauthenticated: vi.fn(),
  }),
}));

vi.mock('vue-router', () => ({
  useRouter: () => ({ beforeEach: vi.fn(), push: mocks.push }),
  useRoute: () => mocks.route,
}));

vi.mock('@/composables/bus', () => ({
  useAuthBus: () => mocks.bus,
}));

// The real useAction and useFormSubmission run on top of these.
vi.mock('@/composables/notifier', () => ({
  useNotifier: () => ({
    error: mocks.notifyError,
    success: vi.fn(),
    progress: vi.fn(),
  }),
}));

vi.mock('@/composables/errorText', () => ({
  useErrorExtractor: () => ({
    extractErrorText: (err: unknown) => String(err),
  }),
}));

vi.mock('@/stores/profile-store', () => ({
  useProfileStore: () => ({
    user: undefined,
  }),
}));

vi.mock('@/services/SetupService', () => ({ createInitialAdmin: vi.fn() }));
vi.mock('@/services/AuthService', () => ({ isCustomAxiosError: vi.fn() }));
vi.mock(
  '@/components/settings/twoFactor/TwoFactorSuggestionDialog.vue',
  () => ({ default: {} }),
);

function httpError(status: number, retryAfter?: string): AxiosError {
  const headers = new AxiosHeaders();
  if (retryAfter !== undefined) {
    headers.set('retry-after', retryAfter);
  }

  return new AxiosError('Request failed', 'ERR', undefined, undefined, {
    status,
    statusText: '',
    headers,
    config: { headers: new AxiosHeaders() },
    data: undefined,
  });
}

describe('auth store session check', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    mocks.bus = new EventBus();
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps the status unknown and retries with backoff while the server is unavailable', async () => {
    mocks.fetchSession
      .mockRejectedValueOnce(httpError(503))
      .mockRejectedValueOnce(httpError(503))
      .mockResolvedValueOnce({});
    const store = useAuthStore();

    await store.init();
    expect(store.status).toBe('unknown');
    expect(mocks.push).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(5_000);
    expect(mocks.fetchSession).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(9_999);
    expect(mocks.fetchSession).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);

    expect(mocks.fetchSession).toHaveBeenCalledTimes(3);
    expect(store.status).toBe('authenticated');
    expect(mocks.notifyError).toHaveBeenCalledOnce();
  });

  it('honours Retry-After on a rate-limited session check', async () => {
    mocks.fetchSession
      .mockRejectedValueOnce(httpError(429, '30'))
      .mockResolvedValueOnce({});
    const store = useAuthStore();

    await store.init();
    await vi.advanceTimersByTimeAsync(29_999);
    expect(mocks.fetchSession).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(1);
    expect(mocks.fetchSession).toHaveBeenCalledTimes(2);
  });

  it('redirects to login once the session is gone', async () => {
    mocks.fetchSession.mockRejectedValue(httpError(401));
    const store = useAuthStore();

    await store.init();
    await vi.advanceTimersByTimeAsync(60_000);

    expect(store.status).toBe('unauthenticated');
    expect(mocks.push).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'login' }),
    );
    expect(mocks.fetchSession).toHaveBeenCalledOnce();
  });

  it('keeps retrying when an auth page resets the form state', async () => {
    mocks.fetchSession.mockRejectedValue(httpError(503));
    const store = useAuthStore();

    await store.init();
    store.reset();
    await vi.advanceTimersByTimeAsync(5_000);

    expect(mocks.fetchSession).toHaveBeenCalledTimes(2);
  });

  it('stops retrying on logout', async () => {
    mocks.fetchSession.mockRejectedValue(httpError(503));
    const store = useAuthStore();

    await store.init();
    mocks.bus?.emit('logout');
    await vi.advanceTimersByTimeAsync(60_000);

    expect(mocks.fetchSession).toHaveBeenCalledOnce();
    expect(store.status).toBe('unauthenticated');
  });

  it('hands the profile to the rest of the app once the session checks out', async () => {
    const profile = { id: 'user-1' };
    mocks.fetchSession.mockResolvedValue(profile);
    const login = vi.fn();
    mocks.bus?.on('login', login);
    const store = useAuthStore();

    await expect(store.checkSession()).resolves.toBe('authenticated');

    expect(store.status).toBe('authenticated');
    expect(login).toHaveBeenCalledWith(profile);
  });
});

describe('auth store logout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.bus = new EventBus();
    setActivePinia(createPinia());
  });

  it('redirects home once the API confirms the logout', async () => {
    mocks.logout.mockResolvedValue(undefined);
    const store = useAuthStore();

    await store.logout();

    expect(mocks.push).toHaveBeenCalledWith('/');
  });

  it('does not redirect when the logout request fails', async () => {
    mocks.logout.mockRejectedValue(httpError(500));
    const store = useAuthStore();

    await expect(store.logout()).rejects.toThrow();

    expect(mocks.push).not.toHaveBeenCalled();
  });
});
