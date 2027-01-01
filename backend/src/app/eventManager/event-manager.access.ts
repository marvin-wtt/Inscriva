import { or } from '@prisma/orm-postgres/orm-client';
import type { ModelRow } from '#core/database/orm.client';

/** Whether a manager's access hasn't run out. In a query: `activeManagers`. */
export function isActive(manager: { expiresAt: Date | null }): boolean {
  return manager.expiresAt === null || manager.expiresAt > new Date();
}

/** A filter for the managers `isActive` accepts. */
export const activeManagers = (
  { expiresAt }: Pick<ModelRow<'EventManager'>, 'expiresAt'>,
  now = new Date(),
) => or(expiresAt.isNull(), expiresAt.gt(now));
