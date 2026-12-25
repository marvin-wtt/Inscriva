import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { reactive } from 'vue';
import { createPinia } from 'pinia';
import { Dialog, QCheckbox, QForm, QToggle } from 'quasar';
import { installQuasarPlugin } from '@/../test/vitest/utils/quasar';
import type {
  PaymentCollection,
  PaymentCollectionUpdateData,
} from '@inscriva/common/entities';
import PaymentSettingsPage from './PaymentSettingsPage.vue';

installQuasarPlugin({ plugins: { Dialog } });

const mocks = vi.hoisted((): { feeStore: Record<string, unknown> } => ({
  feeStore: {},
}));

vi.mock('@/stores/fee-store', () => ({ useFeeStore: () => mocks.feeStore }));
vi.mock('@/stores/fund-store', () => ({
  useFundStore: () => ({ fetchData: () => Promise.resolve() }),
}));
vi.mock('@/stores/finance-store', () => ({
  useFinanceStore: () => ({ fetchData: () => Promise.resolve() }),
}));
vi.mock('@/stores/event-details-store', () => ({
  useEventDetailsStore: () => ({
    data: { countries: ['de', 'fr'] },
    isLoading: false,
    error: null,
    fetchData: () => Promise.resolve(),
  }),
}));
vi.mock('@/services/MessageTemplateService', () => ({
  useMessageTemplateService: () => ({
    fetchMessageTemplates: () =>
      Promise.resolve([
        { trigger: 'payment_requested', group: null, paused: false },
      ]),
  }),
}));
vi.mock('@/composables/permissions', () => ({
  usePermissions: () => ({ can: () => true }),
  useEventRouteAccess: () => ({ canAccessRoute: () => false }),
}));
vi.mock('@/composables/routeKey', () => ({
  useRouteKey: () => () => 'event-1',
}));

const collection = (): PaymentCollection => ({
  settings: {
    methods: ['bank_transfer'],
    autoRequests: false,
    dueRule: 'AFTER_REQUEST',
    dueDays: 14,
    dueDate: null,
    minDueDays: 7,
    autoReminders: false,
    reminderAfterDays: 3,
    reminderIntervalDays: 7,
    maxReminders: 2,
    referenceText: null,
  },
  groups: [
    {
      group: 'de',
      fundId: 'f1',
      fundName: { default: 'Account' },
      cashBox: false,
      bankAccount: { holder: null, iban: 'DE89370400440532013000', bic: null },
    },
    {
      group: 'fr',
      fundId: 'f2',
      fundName: { default: 'Compte' },
      cashBox: false,
      bankAccount: null,
    },
  ],
});

const updateCollection = vi.fn((data: PaymentCollectionUpdateData) => {
  const { settings, groups } = collection();
  return Promise.resolve({ settings: { ...settings, ...data }, groups });
});

async function mountPage() {
  const wrapper = mount(PaymentSettingsPage, {
    global: { plugins: [createPinia()] },
  });
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  updateCollection.mockClear();
  mocks.feeStore = reactive({
    collection: collection(),
    collectionLoading: false,
    collectionError: null,
    fetchCollection: () => Promise.resolve(),
    fetchData: () => Promise.resolve(),
    reloadCollection: vi.fn(),
    updateCollection,
  });
});

describe('PaymentSettingsPage', () => {
  it('saves only what was changed', async () => {
    const wrapper = await mountPage();

    wrapper.findAllComponents(QToggle)[0]?.vm.$emit('update:modelValue', true);
    await flushPromises();
    wrapper.findComponent(QForm).vm.$emit('submit');
    await flushPromises();

    expect(updateCollection).toHaveBeenCalledExactlyOnceWith({
      autoRequests: true,
    });
  });

  it('keeps edits when the settings are read again', async () => {
    const wrapper = await mountPage();

    wrapper.findAllComponents(QToggle)[0]?.vm.$emit('update:modelValue', true);
    await flushPromises();
    mocks.feeStore.collection = collection();
    await flushPromises();

    expect(wrapper.findAllComponents(QToggle)[0]?.props('modelValue')).toBe(
      true,
    );
  });

  it('points out missing bank details and templates', async () => {
    const wrapper = await mountPage();
    const has = (test: string) =>
      wrapper.find(`[data-test="${test}"]`).exists();

    expect(has('payment-add-details')).toBe(true);
    expect(has('payment-reminder-template-missing')).toBe(false);

    wrapper.findAllComponents(QToggle)[1]?.vm.$emit('update:modelValue', true);
    await flushPromises();
    expect(has('payment-reminder-template-missing')).toBe(true);
  });

  it('offers another fund first, or the details for the current one', async () => {
    const wrapper = await mountPage();
    const onDismiss = vi.fn();
    const dialog = vi.fn((options: { componentProps: unknown }) => {
      void options;
      return { onDismiss };
    });
    (wrapper.vm.$q as unknown as { dialog: unknown }).dialog = dialog;

    const row = wrapper.find('[data-test="payment-group-fr"]');
    for (const button of ['payment-change-fund', 'payment-add-details']) {
      await row.find(`[data-test="${button}"]`).trigger('click');
      await flushPromises();
    }

    expect(
      dialog.mock.calls.map(([options]) => options.componentProps),
    ).toEqual([{ forGroup: 'fr' }, { editFundId: 'f2' }]);
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });

  it('lets every group change its fund, with a problem or not', async () => {
    const wrapper = await mountPage();

    // `de` has its details, `fr` lacks them.
    expect(wrapper.findAll('[data-test="payment-change-fund"]')).toHaveLength(
      2,
    );
    expect(wrapper.findAll('[data-test="payment-add-details"]')).toHaveLength(
      1,
    );
  });

  it('hides what a switched-off automation would use', async () => {
    const wrapper = await mountPage();
    const has = (test: string) =>
      wrapper.find(`[data-test="${test}"]`).exists();

    // Requests made by hand use the due date too.
    expect(has('payment-due-days')).toBe(true);
    expect(has('payment-max-reminders')).toBe(false);

    wrapper.findAllComponents(QToggle)[1]?.vm.$emit('update:modelValue', true);
    await flushPromises();
    expect(has('payment-max-reminders')).toBe(true);
  });

  it('needs a way to pay', async () => {
    const wrapper = await mountPage();
    const methods = wrapper.findComponent(QCheckbox);

    methods.vm.$emit('update:modelValue', []);
    await flushPromises();
    wrapper.findComponent(QForm).vm.$emit('submit');
    expect(updateCollection).not.toHaveBeenCalled();

    methods.vm.$emit('update:modelValue', ['cash', 'bank_transfer']);
    await flushPromises();
    wrapper.findComponent(QForm).vm.$emit('submit');
    await flushPromises();
    expect(updateCollection).toHaveBeenCalledExactlyOnceWith({
      methods: ['bank_transfer', 'cash'],
    });
  });
});
