import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { reactive, ref } from 'vue';
import type { InternalField } from '@inscriva/common/entities';
import { useInternalFieldReviewStore } from './internal-field-review-store';

const can = vi.hoisted(() => vi.fn());
const fields = ref<Partial<InternalField>[]>([]);
const settings = reactive({ sensitivityReviewPending: true });

vi.mock('@/stores/internal-field-store', () => ({
  useInternalFieldStore: () => reactive({ data: fields }),
}));
vi.mock('@/composables/permissions', () => ({
  usePermissions: () => ({ can }),
}));
vi.mock('@/composables/eventSettings', () => ({
  useEventSettings: () => ({ settings }),
}));

describe('useInternalFieldReviewStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    can.mockReset().mockReturnValue(true);
    fields.value = [
      { id: 'f1', archivedAt: null },
      { id: 'f2', archivedAt: '2026-12-24T00:00:00.000Z' },
    ];
    settings.sensitivityReviewPending = true;
  });

  it('is pending until completed', () => {
    const store = useInternalFieldReviewStore();
    expect(store.isPending).toBe(true);
    expect(store.pendingCount).toBe(1);

    store.complete();

    expect(store.isPending).toBe(false);
    expect(settings.sensitivityReviewPending).toBe(false);
  });

  it('asks nobody who could not do it', () => {
    can.mockReturnValue(false);

    expect(useInternalFieldReviewStore().isPending).toBe(false);
  });

  it('asks nothing without a field in use', () => {
    fields.value = [{ id: 'f1', archivedAt: '2026-12-24T00:00:00.000Z' }];

    expect(useInternalFieldReviewStore().isPending).toBe(false);
  });
});
