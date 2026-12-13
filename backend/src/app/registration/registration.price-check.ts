import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';

/** The most a registration may owe, in minor units: fits its INT column. */
export const MAX_AMOUNT_DUE = 1_000_000_000;

/**
 * Refuses a quote too large to store. Prices come from the form, and an
 * expression over a typed answer can grow without bound.
 */
export function assertAmountWithinLimit(quotedAmount: number): void {
  if (quotedAmount > MAX_AMOUNT_DUE) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      'The amount due exceeds the maximum',
    );
  }
}
