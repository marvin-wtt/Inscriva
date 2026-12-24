import type { Prisma } from '#generated/prisma/client.js';
import { monotonicFactory } from 'ulidx';

// Ids in order, as the fields are listed in it.
const ulid = monotonicFactory();

/** Registrations read per round trip. */
const BATCH_SIZE = 200;
const MAX_KEY_LENGTH = 191;
const VALUE_PREFIX = 'customData.';
const FILE_PREFIX = 'customFiles.';
const FILE_SLOT_PREFIX = 'custom:';

type JsonRecord = Record<string, unknown>;

export interface TakenOverField {
  key: string;
  label: Record<string, string>;
  type: 'TEXT' | 'FILE';
}

interface StoredKeys {
  values: ReadonlySet<string>;
  files: ReadonlySet<string>;
}

const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function labelOf(value: unknown, key: string): Record<string, string> {
  const entries = isRecord(value)
    ? Object.entries(value).filter(
        (entry): entry is [string, string] =>
          typeof entry[1] === 'string' && entry[1].trim() !== '',
      )
    : [];

  return entries.length > 0 ? Object.fromEntries(entries) : { default: key };
}

/** The value without its empty fields: empty is stored as no key. */
export function withoutEmptyValues(customData: JsonRecord): JsonRecord {
  return Object.fromEntries(
    Object.entries(customData).filter(
      ([, value]) => value !== null && value !== '',
    ),
  );
}

/**
 * The fields an event's columns and registrations use. Until now a column was
 * a field's only definition, so its label is taken from the first table, in
 * their order; a key only registrations hold is its own label. All stay text:
 * guessing "yes" into a checkbox would change what people typed.
 */
export function fieldsOf(
  tables: readonly JsonRecord[],
  stored: StoredKeys,
): TakenOverField[] {
  const fields = new Map<string, TakenOverField>();
  const add = (type: TakenOverField['type'], key: string, label?: unknown) => {
    if (key.includes('.')) {
      throw new Error(
        `The custom field "${key}" has a dot in its name. Rename it first.`,
      );
    }
    if (key.length > MAX_KEY_LENGTH) {
      throw new Error(`The custom field "${key}" has too long a name.`);
    }
    const known = fields.get(key);
    if (known && known.type !== type) {
      throw new Error(
        `The custom field "${key}" is used for a text and for a file. Rename one of them first.`,
      );
    }
    if (!known) {
      fields.set(key, { key, type, label: labelOf(label, key) });
    }
  };

  const order = (table: JsonRecord) =>
    typeof table.order === 'number' ? table.order : Number.MAX_SAFE_INTEGER;
  for (const table of [...tables].sort((a, b) => order(a) - order(b))) {
    const columns = Array.isArray(table.columns) ? table.columns : [];
    for (const column of columns.filter(isRecord)) {
      const path = typeof column.field === 'string' ? column.field : '';
      if (path.length > VALUE_PREFIX.length && path.startsWith(VALUE_PREFIX)) {
        add('TEXT', path.slice(VALUE_PREFIX.length), column.label);
      } else if (
        path.length > FILE_PREFIX.length &&
        path.startsWith(FILE_PREFIX)
      ) {
        add('FILE', path.slice(FILE_PREFIX.length), column.label);
      }
    }
  }
  for (const key of stored.values) {
    add('TEXT', key);
  }
  for (const key of stored.files) {
    add('FILE', key);
  }

  return [...fields.values()];
}

/**
 * Clears the empty values of the event's registrations and returns the keys
 * of the others.
 */
async function storedValues(
  tx: Prisma.TransactionClient,
  eventId: string,
): Promise<Set<string>> {
  const keys = new Set<string>();
  let after = '';

  for (;;) {
    const batch = await tx.registration.findMany({
      where: { eventId, id: { gt: after } },
      select: { id: true, customData: true },
      orderBy: { id: 'asc' },
      take: BATCH_SIZE,
    });
    const last = batch.at(-1);
    if (!last) {
      return keys;
    }
    after = last.id;

    for (const { id, customData } of batch) {
      if (!isRecord(customData)) {
        continue;
      }
      const values = withoutEmptyValues(customData);
      for (const [key, value] of Object.entries(values)) {
        // A name with a dot was stored nested.
        if (isRecord(value)) {
          throw new Error(
            `The custom field "${key}" of registration ${id} holds several values, from a name with a dot. Rename it first.`,
          );
        }
        keys.add(key);
      }
      if (Object.keys(values).length < Object.keys(customData).length) {
        await tx.registration.update({
          where: { id },
          data: { customData: values as Prisma.InputJsonObject },
        });
      }
    }
  }
}

async function storedFiles(
  tx: Prisma.TransactionClient,
  eventId: string,
): Promise<Set<string>> {
  const files = await tx.file.findMany({
    where: {
      registration: { eventId },
      field: { startsWith: FILE_SLOT_PREFIX },
    },
    select: { field: true },
  });

  return new Set(
    files.flatMap(({ field }) =>
      field ? [field.slice(FILE_SLOT_PREFIX.length)] : [],
    ),
  );
}

/**
 * Custom fields become internal fields (architecture/internal-fields.md, 7).
 * None is marked as sensitive, so each event that has some is asked to look
 * through them.
 */
export async function up(tx: Prisma.TransactionClient): Promise<void> {
  const events = await tx.event.findMany({ select: { id: true } });

  for (const { id: eventId } of events) {
    const templates = await tx.tableTemplate.findMany({
      where: { eventId },
      select: { data: true },
      orderBy: { id: 'asc' },
    });
    const stored = {
      values: await storedValues(tx, eventId),
      files: await storedFiles(tx, eventId),
    };

    let fields: TakenOverField[];
    try {
      fields = fieldsOf(
        templates.map(({ data }) => data),
        stored,
      );
    } catch (error) {
      throw new Error(`Event ${eventId}: ${(error as Error).message}`, {
        cause: error,
      });
    }
    if (fields.length === 0) {
      continue;
    }

    await tx.internalField.createMany({
      data: fields.map((field) => ({ id: ulid(), ...field, eventId })),
    });
    await tx.eventSetting.create({
      data: {
        eventId,
        key: 'internal-fields',
        data: { sensitivityReviewPending: true },
      },
    });
  }
}
