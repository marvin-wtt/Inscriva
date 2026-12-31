import type { ModelCallbackTools } from '@prisma/orm-postgres/orm-client';
import type { Contract } from '#generated/database/contract';

export type Raw = ModelCallbackTools<Contract, 'User', 'public'>['fns']['raw'];
export type Column = Parameters<Raw>[1];

/**
 * An `Int` column's value plus one. The database adds it, so concurrent
 * updates each count.
 */
export const increment = (raw: Raw, column: Column) =>
  raw`${column} + 1`.returns('pg/int4@1');

/** A value to sort by whatever its type: Prisma itself sorts no booleans. */
export const sortable = (raw: Raw, column: Column) =>
  raw`${column}`.returns('pg/text@1');

/** A date to sort by, before every other when it was never set. */
export const orEarliest = (raw: Raw, column: Column) =>
  raw`COALESCE(${column}, '-infinity')`.returns('pg/text@1');
