import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { EventBus } from 'quasar';
import type * as QuasarModule from 'quasar';
import {
  MAX_BULK_PAYMENT_REQUESTS,
  type PaymentRequestCreateData,
} from '@inscriva/common/entities';
import { useFeeStore } from '@/stores/fee-store';

const mocks = vi.hoisted(() => ({
  api: {
    fetchRegistrationFees: vi.fn(),
    fetchPaymentCollection: vi.fn(),
    requestPayment: vi.fn(),
  },
  eventBus: undefined as EventBus | undefined,
}));

vi.mock('@/services/APIService', () => ({
  useAPIService: () => mocks.api,
  isAPIServiceError: () => false,
  isNotFoundError: () => false,
}));
vi.mock('quasar', async (importOriginal) => ({
  ...(await importOriginal<typeof QuasarModule>()),
  useQuasar: () => ({ notify: vi.fn() }),
}));
vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));
vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { eventId: 'event-1' } }),
}));
vi.mock('@/composables/bus', () => ({
  useAuthBus: () => (mocks.eventBus ??= new EventBus()),
}));
vi.mock('@/composables/realtime', () => ({
  useRealtimeCollection: vi.fn(),
}));

const ids = Array.from(
  { length: MAX_BULK_PAYMENT_REQUESTS + 120 },
  (_, index) => `r${index}`,
);

beforeEach(() => {
  vi.clearAllMocks();
  setActivePinia(createPinia());
  mocks.api.fetchRegistrationFees.mockResolvedValue([]);
  mocks.api.requestPayment.mockImplementation(
    (_: string, data: PaymentRequestCreateData) =>
      Promise.resolve({ requested: data.registrationIds, skipped: [] }),
  );
});

describe('requestPayment', () => {
  it('splits more registrations than one call takes', async () => {
    const result = await useFeeStore().requestPayment({ registrationIds: ids });

    expect(mocks.api.requestPayment).toHaveBeenCalledTimes(2);
    expect(result.requested).toEqual(ids);
  });

  it('keeps who was asked when a later call fails', async () => {
    mocks.api.requestPayment
      .mockResolvedValueOnce({
        requested: ids.slice(0, MAX_BULK_PAYMENT_REQUESTS),
        skipped: [],
      })
      .mockRejectedValueOnce(new Error('down'));

    const result = await useFeeStore().requestPayment({ registrationIds: ids });

    expect(result.requested).toHaveLength(MAX_BULK_PAYMENT_REQUESTS);
    expect(result.skipped).toHaveLength(120);
    expect(result.skipped[0]?.reason).toBe('FAILED');
  });

  it('rejects when nobody was asked', async () => {
    mocks.api.requestPayment.mockRejectedValue(new Error('down'));

    await expect(
      useFeeStore().requestPayment({ registrationIds: ids }),
    ).rejects.toThrow('down');
  });
});

describe('fetchCollection', () => {
  it('reads the settings again each time', async () => {
    mocks.api.fetchPaymentCollection
      .mockResolvedValueOnce({ settings: {}, groups: [] })
      .mockResolvedValueOnce({ settings: {}, groups: [{ fundId: 'f' }] });
    const store = useFeeStore();

    await store.fetchCollection();
    await store.fetchCollection();

    expect(store.collection?.groups).toHaveLength(1);
  });
});
