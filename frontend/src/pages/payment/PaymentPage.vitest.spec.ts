import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { installQuasarPlugin } from '@/../test/vitest/utils/quasar';
import type { PaymentPage as PaymentPageData } from '@inscriva/common/entities';
import PaymentPage from './PaymentPage.vue';

installQuasarPlugin();

const mocks = vi.hoisted(() => ({ fetchPaymentPage: vi.fn() }));

vi.mock('vue-router', async (original) => ({
  ...(await original<object>()),
  useRoute: () => ({ params: { token: 'token' } }),
}));
vi.mock('@/services/APIService', () => ({
  useAPIService: () => mocks,
  isNotFoundError: (error: Error) => error.message === '404',
}));
vi.mock('@/components/common/QrCode.vue', () => ({
  default: { props: ['value'], template: '<i>{{ value }}</i>' },
}));

const transfer = {
  kind: 'bank_transfer',
  holder: 'Verein e.V.',
  iban: 'DE89370400440532013000',
  bic: null,
} as const;

const data: PaymentPageData = {
  status: 'OPEN',
  eventName: { default: 'Summer' },
  contactEmails: ['event@example.com'],
  name: 'Ada Lovelace',
  reference: 'K7MX-0042',
  currency: 'EUR',
  amount: 5000,
  outstanding: 20000,
  dueOn: '2027-01-10',
  options: [transfer, { kind: 'cash' }],
};

async function mountPage(result: Partial<PaymentPageData> | Error) {
  if (result instanceof Error) {
    mocks.fetchPaymentPage.mockRejectedValue(result);
  } else {
    mocks.fetchPaymentPage.mockResolvedValue({ ...data, ...result });
  }
  const wrapper = mount(PaymentPage, {
    global: { stubs: { QPage: { template: '<div><slot /></div>' } } },
  });
  await flushPromises();

  return {
    wrapper,
    has: (test: string) => wrapper.find(`[data-test="${test}"]`).exists(),
  };
}

beforeEach(() => {
  mocks.fetchPaymentPage.mockReset();
});

describe('PaymentPage', () => {
  it('shows each way to pay, a transfer with its code', async () => {
    const { wrapper, has } = await mountPage({});

    expect(has('payment-cash')).toBe(true);
    expect(wrapper.text()).toContain('DE89 3704 0044 0532 0130 00');
    expect(wrapper.find('[data-test="payment-qr"]').text()).toContain(
      'EUR50.00',
    );
  });

  it('shows no code where the standard has none', async () => {
    const { has } = await mountPage({ currency: 'PLN' });

    expect(has('payment-bank-transfer')).toBe(true);
    expect(has('payment-qr')).toBe(false);
  });

  it('asks for nothing once settled or closed', async () => {
    const settled = await mountPage({ status: 'SETTLED', options: [] });
    expect(settled.has('payment-settled')).toBe(true);
    expect(settled.has('payment-open')).toBe(false);

    const closed = await mountPage({ status: 'CLOSED', options: [] });
    expect(closed.has('payment-closed')).toBe(true);
  });

  it('tells a dead link from a failed request', async () => {
    const gone = await mountPage(new Error('404'));
    expect(gone.has('payment-invalid')).toBe(true);

    const failed = await mountPage(new Error('offline'));
    expect(failed.has('payment-error')).toBe(true);
  });
});
