import {
  changedKeysByAllowList,
  changedValues,
  composeDetails,
} from '#app/audit/audit.diff';
import type { AuditChangePolicy } from '#app/audit/audit.policy';
import type { FundTransfer } from '#generated/prisma/client';
import type { AuditDetails } from '@inscriva/common/entities';

const FIELD_ALLOWLIST: (keyof FundTransfer)[] = [
  'fromFundId',
  'toFundId',
  'amount',
  'transferredOn',
  'note',
  'locale',
];

const VALUE_KEYS = ['amount', 'transferredOn'] as const;

type AuditedTransfer = FundTransfer & { files?: { id: string }[] };

export const fundTransferAuditPolicy: AuditChangePolicy<AuditedTransfer> = {
  entityType: 'fundTransfer',

  locate: (transfer) => ({ entityId: transfer.id, eventId: transfer.eventId }),
  identity: transferIdentity,

  details(before, after) {
    const fields = changedKeysByAllowList(before, after, FIELD_ALLOWLIST);
    const fileIds = (t: AuditedTransfer | null | undefined) =>
      (t?.files ?? [])
        .map((file) => file.id)
        .sort()
        .join();
    if (fileIds(before) !== fileIds(after)) {
      fields.push('files');
    }
    if (fields.length === 0) {
      return {};
    }

    return composeDetails({
      changedFields: fields,
      values: changedValues(before, after, VALUE_KEYS),
      ...transferIdentity(after ?? before),
    });
  },
};

function transferIdentity(
  transfer: Pick<FundTransfer, 'number' | 'amount'> | null | undefined,
): AuditDetails {
  if (!transfer) {
    return {};
  }

  return { context: { number: transfer.number, amount: transfer.amount } };
}
