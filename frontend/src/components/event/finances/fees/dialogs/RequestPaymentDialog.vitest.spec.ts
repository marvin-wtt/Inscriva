import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { QCheckbox } from 'quasar';
import { installQuasarPlugin } from '@/../test/vitest/utils/quasar';
import type { RegistrationFee } from '@inscriva/common/entities';
import RequestPaymentDialog from './RequestPaymentDialog.vue';

installQuasarPlugin();

const mocks = vi.hoisted(() => ({ requestPayment: vi.fn() }));

vi.mock('@/stores/fee-store', () => ({
  useFeeStore: () => ({
    fetchCollection: vi.fn(),
    requestPayment: mocks.requestPayment,
    collection: {
      settings: { dueRule: 'AFTER_REQUEST', dueDays: 14, minDueDays: 7 },
    },
  }),
}));
vi.mock('@/composables/feeRequest', () => ({
  useFeeRequest: () => ({
    today: { value: '2099-01-01' },
    lacksOptions: ({ id }: RegistrationFee) => id === 'no-options',
  }),
}));
vi.mock('@/stores/event-details-store', () => ({
  useEventDetailsStore: () => ({
    data: { timezone: 'UTC', startAt: '2099-07-01T00:00:00.000Z' },
  }),
}));

const fee = (id: string, asked: boolean) =>
  ({
    id,
    firstName: id,
    lastName: '',
    reference: id,
    balance: { currency: 'EUR', outstanding: 20000 },
    requests: asked ? [{ id: 'r', amount: 5000 }] : [],
  }) as unknown as RegistrationFee;

function open(fees: RegistrationFee[], bulk: boolean) {
  const wrapper = mount(RequestPaymentDialog, {
    props: { fees, bulk },
    global: {
      stubs: {
        ResponsiveDialog: { template: '<div><slot /></div>' },
        DialogCard: {
          emits: ['submit'],
          template: '<form @submit.prevent="$emit(\'submit\')"><slot /></form>',
        },
        EventDateInput: true,
        AmountInput: true,
      },
    },
  });
  const ids = async () => {
    mocks.requestPayment.mockClear();
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    return mocks.requestPayment.mock.calls[0]?.[0].registrationIds as
      string[] | undefined;
  };
  const deposit = async () => {
    wrapper.findComponent(QCheckbox).vm.$emit('update:modelValue', true);
    await flushPromises();
  };

  return { ids, deposit };
}

beforeEach(() => {
  mocks.requestPayment.mockResolvedValue({ requested: [], skipped: [] });
});

describe('RequestPaymentDialog', () => {
  it('asks a list for a deposit only where none was asked before', async () => {
    const { ids, deposit } = open(
      [fee('new', false), fee('asked', true)],
      true,
    );
    expect(await ids()).toEqual(['new', 'asked']);

    await deposit();
    expect(await ids()).toEqual(['new']);
  });

  it('leaves out who has no way to pay', async () => {
    const list = [fee('new', false), fee('no-options', false)];
    expect(await open(list, true).ids()).toEqual(['new']);
    expect(await open([fee('no-options', false)], false).ids()).toBeUndefined();
  });

  it('sends nothing when the whole list was asked before', async () => {
    const { ids, deposit } = open([fee('asked', true)], true);
    await deposit();

    expect(await ids()).toBeUndefined();
  });

  it('lets a single registration be asked for another deposit', async () => {
    const { ids, deposit } = open([fee('asked', true)], false);
    await deposit();

    expect(await ids()).toEqual(['asked']);
  });
});
