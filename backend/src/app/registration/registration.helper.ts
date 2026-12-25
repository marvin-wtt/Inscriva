import type { Event, File } from '#generated/prisma/client';
import type { ProofFile } from '@inscriva/common/entities';
import { formFileSlots, linkedFileSlots } from '@inscriva/common/form';
import { eventGroup } from '@inscriva/common/domain/event';
import { pickSlotFile } from '#app/file/file.utils';
import type { PrismaTransaction } from '#core/database/transaction';
import { formChangedError } from './registration.displayed.js';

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

/**
 * Field namespace for the copies of the files proof texts linked to
 * (`field = 'proof:<slot>'`): the documents as shown, kept with the
 * registration. A copy shares its event file's stored blob.
 */
export const PROOF_FILE_FIELD_PREFIX = 'proof:';

/** The kept proof files by slot; other files are skipped. */
export function proofFileSlots(
  files: { id: string; field: string | null; originalName?: string }[],
): Record<string, ProofFile> {
  return Object.fromEntries(
    files.flatMap((file) =>
      file.field?.startsWith(PROOF_FILE_FIELD_PREFIX)
        ? [
            [
              file.field.slice(PROOF_FILE_FIELD_PREFIX.length),
              { id: file.id, name: file.originalName ?? '' },
            ],
          ]
        : [],
    ),
  );
}

/**
 * The event files the proof texts link to, by slot: what each link served
 * when the form was submitted (`fileSlotPath`, `pickSlotFile`). Not a private
 * file: the registrant's link was refused, so it was never shown.
 */
export function linkedProofFiles<T extends File>(
  event: Pick<Event, 'id' | 'form' | 'countries'> & { slotFiles: T[] },
  texts: string[],
  locale: string,
  group: string | null,
): Map<string, T> {
  const slots = linkedFileSlots(texts, event.id, formFileSlots(event.form));
  const files = new Map<string, T>();
  for (const slot of slots) {
    // As the slot route resolves a link without a group.
    const file = pickSlotFile(
      event.slotFiles,
      slot,
      locale,
      eventGroup(event, group),
    );
    if (file?.accessLevel === 'public') {
      files.set(slot, file);
    }
  }

  return files;
}

/**
 * The proof files as they are now, to copy inside the Serializable create.
 * Its reads lock the rows, so until the copies are committed a deletion can't
 * drop the blob, nor a finishing upload miss them. One deleted since the event
 * was loaded refuses the submission.
 */
export async function lockProofFiles(
  tx: PrismaTransaction,
  files: Map<string, Pick<File, 'id'>>,
): Promise<Map<string, File>> {
  if (files.size === 0) {
    return new Map();
  }

  const rows = await tx.file.findMany({
    where: { id: { in: [...files.values()].map((file) => file.id) } },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));

  return new Map(
    [...files].map(([slot, { id }]) => {
      const file = byId.get(id);
      if (!file) {
        throw formChangedError();
      }
      return [slot, file];
    }),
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
