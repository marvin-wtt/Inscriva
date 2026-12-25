import { describe, expect, it } from 'vitest';
import {
  paymentLinkToken,
  readPaymentLinkToken,
} from '#app/paymentRequest/payment-link';
import { ulid } from '#utils/ulid';

describe('payment link tokens', () => {
  const id = ulid();

  it('lead back to their request, the same each time', () => {
    const token = paymentLinkToken(id, 'secret');

    expect(readPaymentLinkToken(token, 'secret')).toBe(id);
    expect(paymentLinkToken(id, 'secret')).toBe(token);
    expect(encodeURIComponent(token)).toBe(token);
  });

  it('are refused for another request, secret or a cut signature', () => {
    const token = paymentLinkToken(id, 'secret');

    expect(readPaymentLinkToken(token, 'other')).toBeNull();
    expect(
      readPaymentLinkToken(ulid() + token.slice(id.length), 'secret'),
    ).toBeNull();
    expect(readPaymentLinkToken(token.slice(0, -2), 'secret')).toBeNull();
    expect(readPaymentLinkToken(id, 'secret')).toBeNull();
    expect(readPaymentLinkToken('', 'secret')).toBeNull();
  });
});
