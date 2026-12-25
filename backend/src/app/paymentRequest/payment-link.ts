import { createHmac, timingSafeEqual } from 'node:crypto';
import { deriveKey } from '#core/encryption';

// Part of every link sent: a change breaks them all.
const PURPOSE = 'payment-link';
const ID_LENGTH = 26;
const SIGNATURE_BYTES = 16;

/**
 * A payment link's token: the request's id and its signature. Nothing is
 * stored, so each reminder carries the same link, and it ends with its request.
 */
export function paymentLinkToken(requestId: string, secret: string): string {
  return requestId + sign(requestId, secret).toString('base64url');
}

/** The request a token was issued for; `null` when it wasn't. */
export function readPaymentLinkToken(
  token: string,
  secret: string,
): string | null {
  const requestId = token.slice(0, ID_LENGTH);
  const given = Buffer.from(token.slice(ID_LENGTH), 'base64url');
  const expected = sign(requestId, secret);

  return given.length === expected.length && timingSafeEqual(given, expected)
    ? requestId
    : null;
}

function sign(requestId: string, secret: string): Buffer {
  return createHmac('sha256', deriveKey(secret, PURPOSE))
    .update(requestId)
    .digest()
    .subarray(0, SIGNATURE_BYTES);
}
