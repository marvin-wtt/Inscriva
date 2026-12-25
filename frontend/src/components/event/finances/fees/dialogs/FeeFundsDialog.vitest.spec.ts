import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { ref } from 'vue';
import { installQuasarPlugin } from '@/../test/vitest/utils/quasar';
import FundSelect from '@/components/event/finances/FundSelect.vue';
import FeeFundsDialog from './FeeFundsDialog.vue';

installQuasarPlugin();

const mocks = vi.hoisted(() => ({ updateFeeFunds: vi.fn() }));

vi.mock('pinia', async (original) => ({
  ...(await original<object>()),
  storeToRefs: (store: object) => store,
}));
vi.mock('@/stores/event-details-store', () => ({
  useEventDetailsStore: () => ({ data: ref({ countries: ['de', 'fr'] }) }),
}));
vi.mock('@/stores/fund-store', () => ({
  useFundStore: () => ({
    feeFunds: { de: 'f1', fr: 'f1' },
    activeFunds: [],
    updateFeeFunds: mocks.updateFeeFunds,
  }),
}));
vi.mock('@/stores/fee-store', () => ({
  useFeeStore: () => ({ registrations: [] }),
}));
vi.mock('@/stores/finance-store', () => ({
  useFinanceStore: () => ({ canChange: () => true, settings: null }),
}));
vi.mock('@/composables/financeFormat', () => ({
  useFinanceFormat: () => ({ money: String, fundName: String }),
}));
vi.mock('@/composables/groupLabel', () => ({
  useGroupLabel: () => (group: string) => group,
}));
vi.mock('@/composables/permissions', () => ({
  usePermissions: () => ({ can: () => true }),
}));

function mountDialog(props: { forGroup?: string }) {
  return mount(FeeFundsDialog, {
    props,
    global: {
      stubs: {
        ResponsiveDialog: { template: '<div><slot /></div>' },
        DialogCard: {
          emits: ['submit'],
          template: '<form @submit.prevent="$emit(\'submit\')"><slot /></form>',
        },
        FundSelect: true,
        MBtn: true,
      },
    },
  });
}

beforeEach(() => {
  mocks.updateFeeFunds.mockReset();
});

describe('FeeFundsDialog', () => {
  it('shows every group, or only the one it was opened for', () => {
    expect(mountDialog({}).findAllComponents(FundSelect)).toHaveLength(2);
    expect(
      mountDialog({ forGroup: 'fr' }).findAllComponents(FundSelect),
    ).toHaveLength(1);
  });

  it('leaves the other groups alone when saving one', async () => {
    const wrapper = mountDialog({ forGroup: 'fr' });
    wrapper.findComponent(FundSelect).vm.$emit('update:modelValue', 'f2');
    await flushPromises();
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(mocks.updateFeeFunds).toHaveBeenCalledWith({ fr: 'f2' });
  });
});
