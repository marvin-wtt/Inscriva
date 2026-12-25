import type { MessageDelivery } from '#generated/prisma/client';

export type MailDelivery = Pick<
  MessageDelivery,
  'batchId' | 'createdAt' | 'bouncedAt'
>;

/**
 * Whether the latest mail among `deliveries` (newest first) reached nobody. A
 * mail has one delivery per address; it counts as bounced once all of them did.
 */
export function latestMailBounced(deliveries: readonly MailDelivery[]) {
  const latest = deliveries.at(0);
  if (!latest) {
    return false;
  }
  const mail =
    latest.batchId === null
      ? [latest]
      : deliveries.filter(({ batchId }) => batchId === latest.batchId);

  return mail.every(({ bouncedAt }) => bouncedAt !== null);
}
