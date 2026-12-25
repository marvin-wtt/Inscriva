import { describe, expect, it } from 'vitest';
import {
  defaultPaymentMethods,
  paymentOptions,
} from '../../../../src/domain/payment/index.js';

const account = {
  holder: 'Verein e.V.',
  iban: 'DE89370400440532013000',
  bic: 'COBADEFFXXX',
};

describe('paymentOptions', () => {
  it('offers every chosen method, a transfer first', () => {
    expect(paymentOptions(account, ['cash', 'bank_transfer'])).toEqual([
      { kind: 'bank_transfer', ...account },
      { kind: 'cash' },
    ]);
  });

  it('leaves out what was not chosen', () => {
    expect(paymentOptions(account, ['cash'])).toEqual([{ kind: 'cash' }]);
  });

  it('offers no transfer without an account', () => {
    expect(paymentOptions(null, ['bank_transfer'])).toEqual([]);
    expect(paymentOptions(null, ['bank_transfer', 'cash'])).toEqual([
      { kind: 'cash' },
    ]);
  });
});

describe('defaultPaymentMethods', () => {
  it('follows the kinds of the fee funds', () => {
    expect(defaultPaymentMethods([{ cashBox: false }])).toEqual([
      'bank_transfer',
    ]);
    expect(defaultPaymentMethods([{ cashBox: true }])).toEqual(['cash']);
    expect(
      defaultPaymentMethods([{ cashBox: true }, { cashBox: false }]),
    ).toEqual(['bank_transfer', 'cash']);
  });
});
