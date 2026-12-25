import { describe, expect, it } from 'vitest';
import { loggablePath } from '#core/router/loggable-path';
import { paymentLinkToken } from '#app/paymentRequest/payment-link';

const ID = '01HZX3V7Q8M9N0P1R2S3T4V5W6';

describe('loggablePath', () => {
  it('hides the token of a payment link', () => {
    const token = paymentLinkToken(ID, 'secret');

    expect(loggablePath(`/api/v1/payment-pages/${token}/`)).toBe(
      '/api/v1/payment-pages/***/',
    );
    expect(loggablePath(`/pay/${token}?a=b`)).toBe('/pay/***');
  });

  it('keeps ids and file names, and drops the query', () => {
    expect(loggablePath(`/api/v1/events/${ID}/payments?token=x`)).toBe(
      `/api/v1/events/${ID}/payments`,
    );
    const asset = `/assets/${'a'.repeat(50)}.js`;
    expect(loggablePath(asset)).toBe(asset);
  });
});
