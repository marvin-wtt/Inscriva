import { describe, expect, it } from 'vitest';
import { epcQrPayload } from '../../../../src/domain/payment/index.js';

const account = {
  holder: 'Verein e.V.',
  iban: 'DE89 3704 0044 0532 0130 00',
  bic: 'COBADEFFXXX',
};
const payment = { amount: 12050, currency: 'EUR', reference: 'K7MX-0042' };

describe('epcQrPayload', () => {
  it('fills in the transfer by the standard, line by line', () => {
    expect(epcQrPayload(account, payment)).toBe(
      'BCD\n002\n1\nSCT\nCOBADEFFXXX\nVerein e.V.\nDE89370400440532013000\nEUR120.50\n\n\nK7MX-0042',
    );
  });

  it('leaves the BIC line empty without one', () => {
    expect(
      epcQrPayload({ ...account, bic: null }, payment)?.split('\n')[4],
    ).toBe('');
  });

  it('keeps the holder to one line of 70 characters', () => {
    const holder = `Verein\n${'x'.repeat(100)}`;
    const line = epcQrPayload({ ...account, holder }, payment)?.split('\n')[5];

    expect(line).toHaveLength(70);
    expect(line?.startsWith('Verein x')).toBe(true);
  });

  it('has none for other currencies, no holder or nothing to pay', () => {
    expect(epcQrPayload(account, { ...payment, currency: 'PLN' })).toBeNull();
    expect(epcQrPayload({ ...account, holder: null }, payment)).toBeNull();
    expect(epcQrPayload(account, { ...payment, amount: 0 })).toBeNull();
  });
});
