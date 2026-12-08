import {
  changedKeysByAllowList,
  changedValues,
  composeDetails,
} from '#app/audit/audit.diff';
import type { AuditChangePolicy } from '#app/audit/audit.policy';
import type { FinanceFund } from '#generated/prisma/client';

const FIELD_ALLOWLIST: (keyof FinanceFund)[] = [
  'name',
  'kind',
  'bankAccountHolder',
  'bankIban',
  'bankBic',
  'openingBalance',
  'position',
  'archivedAt',
];

const VALUE_KEYS = ['openingBalance'] as const;

export const financeFundAuditPolicy: AuditChangePolicy<FinanceFund> = {
  entityType: 'financeFund',

  locate: (fund) => ({ entityId: fund.id, eventId: fund.eventId }),

  details(before, after) {
    const fields = changedKeysByAllowList(before, after, FIELD_ALLOWLIST);
    if (fields.length === 0) {
      return {};
    }

    return composeDetails({
      changedFields: fields,
      values: changedValues(before, after, VALUE_KEYS),
    });
  },
};
