import type { Column, Raw } from '#core/database/expressions';
import type { Condition } from '#core/database/orm.client';

/** What a list is sorted by: a column or expression, then the id. */
interface Position<T> {
  value: T;
  id: T;
}

/**
 * A page out of rows read with `limit(limit + 1)`: the extra one only tells
 * whether another page follows, which starts behind `nextCursor`.
 */
export function pageOf<T extends { id: string }>(rows: T[], limit: number) {
  const page = rows.slice(0, limit);

  return {
    page,
    nextCursor: rows.length > limit ? (page.at(-1)?.id ?? null) : null,
  };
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
