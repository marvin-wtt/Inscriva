import { describe, expect, it } from 'vitest';
import { latestMailBounced } from '#app/paymentRequest/payment-request.bounce';

const createdAt = new Date('2027-01-01T00:00:00Z');
const mail = (batchId: string | null, bounced: boolean) => ({
  batchId,
  createdAt,
  bouncedAt: bounced ? createdAt : null,
});

describe('latestMailBounced', () => {
  it('is false without a mail', () => {
    expect(latestMailBounced([])).toBe(false);
  });

  it('needs every address of the mail to bounce', () => {
    expect(latestMailBounced([mail('b', true), mail('b', false)])).toBe(false);
    expect(latestMailBounced([mail('b', false), mail('b', true)])).toBe(false);
    expect(latestMailBounced([mail('b', true), mail('b', true)])).toBe(true);
  });

  it('ignores earlier mails', () => {
    expect(latestMailBounced([mail('b', true), mail('a', false)])).toBe(true);
    expect(latestMailBounced([mail('b', false), mail('a', true)])).toBe(false);
  });

  it('judges a mail without a batch on its own', () => {
    expect(latestMailBounced([mail(null, true), mail(null, false)])).toBe(true);
  });
});
