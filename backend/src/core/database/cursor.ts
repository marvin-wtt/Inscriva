import type { Column, Raw } from '#core/database/expressions';
import type { Condition } from '#core/database/orm.client';

/** What a list is sorted by: a column or expression, then the id. */
interface Position<T> {
  value: T;
  id: T;
}

/**
 * Whether `row` comes after `last` in a list sorted by its value, then its id:
 * the condition of the page starting behind `last`. For a date that can be
 * null, sort by `orEarliest`.
 */
export function isPast(
  raw: Raw,
  row: Position<Column>,
  last: Position<string | number | boolean | Date | null>,
  sortType: 'asc' | 'desc',
): Condition {
  const value =
    last.value instanceof Date
      ? last.value.toISOString()
      : (last.value ?? '-infinity');
  const id = String(last.id);

  return sortType === 'asc'
    ? raw`(${row.value}, ${row.id}) > (${value}, ${id})`.returns('pg/bool@1')
    : raw`(${row.value}, ${row.id}) < (${value}, ${id})`.returns('pg/bool@1');
}
