import type { ModelCallbackTools } from '@prisma/orm-postgres/orm-client';
import type { Contract } from '#generated/database/contract';

export type Raw = ModelCallbackTools<Contract, 'User', 'public'>['fns']['raw'];
export type Column = Parameters<Raw>[1];

/**
 * A column to sort by, whatever its type. Prisma refuses to sort booleans, so
 * this calls the value text; the SQL is still the plain column, without a cast.
 * See https://github.com/prisma/orm/issues/30385
 */
export const sortable = (raw: Raw, column: Column) =>
  raw`${column}`.returns('pg/text@1');

/**
 * A date to sort by, before every other when it was never set. Prisma's
 * `cursor()` can't page such an order: it refuses `nulls: 'first' | 'last'`.
 * See https://github.com/prisma/orm/issues/31530
 */
export const orEarliest = (raw: Raw, column: Column) =>
  raw`COALESCE(${column}, '-infinity')`.returns('pg/text@1');
