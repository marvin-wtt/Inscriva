import type { PerGroup } from '../entities/index.js';

function isGroupRecord<T>(value: PerGroup<T>): value is Record<string, T> {
  return typeof value === 'object' && value !== null;
}

/**
 * A `PerGroup` value for one group. Without a group only a value that is the
 * same in every group resolves: guessing another group's limit or contact
 * would be wrong rather than incomplete.
 */
export function forGroup<T>(
  value: PerGroup<T> | null | undefined,
  group: string | null | undefined,
): T | undefined {
  if (value === null || value === undefined || !isGroupRecord(value)) {
    return value ?? undefined;
  }

  if (group) {
    return value[group.toLowerCase()];
  }

  const values = allGroupValues(value);
  return values.length === 1 ? values[0] : undefined;
}

/** `fn` applied to the one value, or to each group's. */
export function mapPerGroup<T, U>(
  value: PerGroup<T>,
  fn: (value: T) => U,
): PerGroup<U> {
  if (!isGroupRecord(value)) {
    return fn(value);
  }

  return Object.fromEntries(
    Object.entries(value).map(([group, entry]) => [group, fn(entry)]),
  );
}

/** Every group's distinct value, for when no single group applies. */
export function allGroupValues<T>(value: PerGroup<T>): T[] {
  return isGroupRecord(value) ? [...new Set(Object.values(value))] : [value];
}

/** The sum over every group, e.g. an event's total participant limit. */
export function sumGroupValues(value: PerGroup<number>): number {
  return isGroupRecord(value)
    ? Object.values(value).reduce((sum, count) => sum + count, 0)
    : value;
}
