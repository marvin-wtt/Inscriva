import { describe, expect, it } from 'vitest';
import {
  assertAmountWithinLimit,
  MAX_AMOUNT_DUE,
} from '#app/registration/registration.price-check';

describe('assertAmountWithinLimit', () => {
  it('accepts the maximum', () => {
    expect(() => assertAmountWithinLimit(MAX_AMOUNT_DUE)).not.toThrow();
  });

  it('refuses more than can be stored', () => {
    expect(() => assertAmountWithinLimit(MAX_AMOUNT_DUE + 1)).toThrow(
      expect.objectContaining({ statusCode: 400 }),
    );
  });
});
