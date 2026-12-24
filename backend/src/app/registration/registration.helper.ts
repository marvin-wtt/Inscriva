/**
 * Field namespace on `File` rows for custom registration files
 * (`field = 'custom:<slot>'`). The File row is the single source of truth for
 * these assignments; the API's `Registration.files` record is derived from it.
 * The prefix separates custom files from form files (`field = sessionId`).
 */
export const CUSTOM_FILE_FIELD_PREFIX = 'custom:';

/** Custom file slot name → attached file id; other files are skipped. */
export function customFileSlots(
  files: { id: string; field: string | null }[],
): Record<string, string> {
  return Object.fromEntries(
    files.flatMap((file) =>
      file.field?.startsWith(CUSTOM_FILE_FIELD_PREFIX)
        ? [[file.field.slice(CUSTOM_FILE_FIELD_PREFIX.length), file.id]]
        : [],
    ),
  );
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Merges changed custom fields into the stored ones (JSON Merge Patch, RFC
 * 7386): fields left out keep their value, `null` removes one. Objects merge
 * by key, as a field name with a dot is stored nested.
 */
export function mergeCustomData(
  stored: unknown,
  changes: Record<string, unknown>,
): Record<string, unknown> {
  const merged = new Map(Object.entries(isRecord(stored) ? stored : {}));

  for (const [key, value] of Object.entries(changes)) {
    if (value === null) {
      merged.delete(key);
    } else {
      merged.set(
        key,
        isRecord(value) ? mergeCustomData(merged.get(key), value) : value,
      );
    }
  }

  return Object.fromEntries(merged);
}
