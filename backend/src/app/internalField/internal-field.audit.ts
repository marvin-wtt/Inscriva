import { changedKeysByAllowList, composeDetails } from '#app/audit/audit.diff';
import type { AuditChangePolicy } from '#app/audit/audit.policy';
import type { InternalField } from '#generated/prisma/client';

const FIELD_ALLOWLIST: (keyof InternalField)[] = [
  'label',
  'type',
  'options',
  'privacyCategory',
  'archivedAt',
];

export const internalFieldAuditPolicy: AuditChangePolicy<InternalField> = {
  entityType: 'internalField',

  locate: (field) => ({ entityId: field.id, eventId: field.eventId }),
  // Names the field once it's gone; a label, never what was entered.
  identity: (field) => ({ context: { key: field.key } }),

  details(before, after) {
    return composeDetails({
      changedFields: changedKeysByAllowList(before, after, FIELD_ALLOWLIST),
      context: after ? { key: after.key } : {},
    });
  },
};
