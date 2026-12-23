import type { File } from '#generated/prisma/client.js';
import { selectFileByLocale } from '@inscriva/common/form';

export function fileNameExtension(fileName: string): string {
  if (!fileName.includes('.')) {
    return '';
  }

  const extension = fileName.split('.').pop() ?? '';

  // Reject extensions containing path separators or non-alphanumeric characters
  // to prevent path traversal via crafted filenames.
  if (!/^[a-zA-Z0-9]+$/.test(extension)) {
    return '';
  }

  return `.${extension}`;
}

// Multer names the fields of a multi-file upload `files[<key>]`.
export function extractKeyFromFieldName(fieldName: string): string {
  const match = /^files\[(.+)]$/.exec(fieldName);
  return match ? match[1] : fieldName;
}

export type SlotFile = Pick<
  File,
  | 'id'
  | 'field'
  | 'group'
  | 'locale'
  | 'uploadStatus'
  | 'accessLevel'
  | 'createdAt'
>;

/** Slot names ignore case, as the database's collation compares them. */
export function isSameSlot(field: string | null, slot: string): boolean {
  return field?.toLowerCase() === slot.toLowerCase();
}

/**
 * The best-matching file among a model's `files` for a form slot
 * ({_file.<slot>}), group and locale. Readiness and access are the caller's
 * to check.
 *
 * The group narrows first: a file of the group, else one for every group —
 * never another group's, since its terms are not this one's. Within those the
 * locale decides. Ready files are tried first so a replacement still uploading
 * doesn't shadow the one being served; on a tied locale public beats private
 * and newer beats older.
 */
export function pickSlotFile<T extends SlotFile>(
  files: T[],
  slot: string,
  locale: string | undefined,
  group: string | null,
): T | null {
  const inSlot = files
    .filter((file) => isSameSlot(file.field, slot))
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const pools = [
    ...(group ? [inSlot.filter((file) => file.group === group)] : []),
    inSlot.filter((file) => file.group === null),
  ];
  const targetLocale = locale ?? 'en';

  for (const pool of pools) {
    const file = pickByLocale(pool, targetLocale);
    if (file) {
      return file;
    }
  }

  return null;
}

function pickByLocale<T extends SlotFile>(
  files: T[],
  locale: string,
): T | null {
  const ready = files
    .filter((file) => file.uploadStatus === 'READY')
    // Stable sort: newest-first order is kept within each access level.
    .sort(
      (a, b) =>
        Number(b.accessLevel === 'public') - Number(a.accessLevel === 'public'),
    );

  return (
    selectFileByLocale(ready, locale) ??
    selectFileByLocale(files, locale) ??
    ready.at(0) ??
    files.at(0) ??
    null
  );
}
