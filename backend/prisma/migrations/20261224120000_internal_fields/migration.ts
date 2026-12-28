import type { Prisma } from '#generated/prisma/client.js';
import { monotonicFactory } from 'ulidx';

// Ids in order, as the fields are listed in it.
const ulid = monotonicFactory();

/** Registrations read per round trip. */
const BATCH_SIZE = 200;
const MAX_KEY_LENGTH = 191;
// Leaves room for a number, and for the prefix of a file's slot.
const RENAMED_KEY_LENGTH = 100;
const VALUE_PREFIX = 'customData.';
const FILE_PREFIX = 'customFiles.';
const FILE_SLOT_PREFIX = 'custom:';

type JsonRecord = Record<string, unknown>;

export interface TakenOverField {
  /** What it was called; differs from the key only if that couldn't be kept. */
  name: string;
  key: string;
  label: Record<string, string>;
  type: 'TEXT' | 'FILE';
}

interface StoredNames {
  values: ReadonlySet<string>;
  files: ReadonlySet<string>;
}

const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const columnsOf = (table: JsonRecord): JsonRecord[] =>
  Array.isArray(table.columns) ? table.columns.filter(isRecord) : [];

function labelOf(value: unknown, key: string): Record<string, string> {
  const entries = isRecord(value)
    ? Object.entries(value).filter(
        (entry): entry is [string, string] =>
          typeof entry[1] === 'string' && entry[1].trim() !== '',
      )
    : [];

  return entries.length > 0 ? Object.fromEntries(entries) : { default: key };
}

/**
 * The entered values by the name the field had. One with a dot was stored
 * nested (`bus.seat` as `{ bus: { seat } }`); empty is stored as no key.
 */
export function storedValues(customData: unknown, path = ''): JsonRecord {
  if (!isRecord(customData)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(customData).flatMap(([key, value]) => {
      const name = path + key;
      if (isRecord(value)) {
        return Object.entries(storedValues(value, `${name}.`));
      }
      return value === null || value === '' ? [] : [[name, value]];
    }),
  );
}

// The database, which also finds a field's files by its key, tells neither
// case, accents nor trailing spaces apart.
const { compare } = new Intl.Collator('en', { sensitivity: 'base' });
const sameKey = (a: string, b: string) =>
  compare(a.trimEnd(), b.trimEnd()) === 0;

const isUsableKey = (name: string) =>
  !name.includes('.') && name === name.trim() && name.length <= MAX_KEY_LENGTH;

function freeKey(name: string, taken: readonly string[]): string {
  const base =
    name.replaceAll('.', '_').trim().slice(0, RENAMED_KEY_LENGTH).trimEnd() ||
    'field';

  let key = base;
  for (let i = 2; taken.some((other) => sameKey(other, key)); i++) {
    key = `${base}_${i.toString()}`;
  }

  return key;
}

/**
 * The fields an event's columns and registrations use. Until now a column was
 * a field's only definition, so its label is taken from the first table, in
 * their order; a key only registrations hold is its own label. All stay text:
 * guessing "yes" into a checkbox would change what people typed.
 *
 * A name becomes the key, unless it has a dot or another field's key is too
 * close to it: then it gets a new one.
 */
export function fieldsOf(
  tables: readonly JsonRecord[],
  stored: StoredNames,
): TakenOverField[] {
  const fields = new Map<string, Omit<TakenOverField, 'key'>>();
  const add = (type: TakenOverField['type'], name: string, label?: unknown) => {
    const id = `${type}:${name}`;
    if (!fields.has(id)) {
      fields.set(id, { name, type, label: labelOf(label, name) });
    }
  };

  const order = (table: JsonRecord) =>
    typeof table.order === 'number' ? table.order : Number.MAX_SAFE_INTEGER;
  for (const table of [...tables].sort((a, b) => order(a) - order(b))) {
    for (const column of columnsOf(table)) {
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
  for (const name of stored.values) {
    add('TEXT', name);
  }
  for (const name of stored.files) {
    add('FILE', name);
  }

  // Usable names first, so none of them has to give way to a new key.
  const keys = new Map<string, string>();
  for (const [id, { name }] of fields) {
    if (
      isUsableKey(name) &&
      ![...keys.values()].some((key) => sameKey(key, name))
    ) {
      keys.set(id, name);
    }
  }

  return [...fields].map(([id, field]) => {
    const key = keys.get(id) ?? freeKey(field.name, [...keys.values()]);
    keys.set(id, key);

    return { ...field, key };
  });
}

/** The table or column with its conditions rewritten. */
const mapExpressions = (
  record: JsonRecord,
  names: readonly string[],
  rewrite: (expression: string) => string,
): JsonRecord => ({
  ...record,
  ...Object.fromEntries(
    names.flatMap((name) => {
      const value = record[name];
      return typeof value === 'string' ? [[name, rewrite(value)]] : [];
    }),
  ),
});

/**
 * The table with its conditions naming values as `{name}`. The app no longer
 * reads the older `$name`, which would match nothing without a word.
 */
export function withoutLegacyVariables(table: JsonRecord): JsonRecord {
  const rewrite = (expression: string) =>
    expression.replace(/(?<![\w{])\$([A-Za-z]\w*(?:\.\w+)*)/g, '{$1}');

  return {
    ...mapExpressions(table, ['filter'], rewrite),
    ...(Array.isArray(table.columns)
      ? {
          columns: table.columns.map((column: unknown) =>
            isRecord(column)
              ? mapExpressions(column, ['showIf', 'hideIf'], rewrite)
              : column,
          ),
        }
      : {}),
  };
}

/** The table with its columns and conditions reading the fields' new keys. */
export function renameInTable(
  table: JsonRecord,
  renamed: readonly TakenOverField[],
): JsonRecord {
  const paths = new Map(
    renamed.map(({ type, name, key }) => {
      const prefix = type === 'FILE' ? FILE_PREFIX : VALUE_PREFIX;
      return [prefix + name, prefix + key];
    }),
  );
  const rewrite = (expression: string) =>
    expression.replace(/\{([^{}]+)\}/g, (match, path: string) => {
      const to = paths.get(path.trim());
      return to === undefined ? match : `{${to}}`;
    });

  return {
    ...mapExpressions(table, ['filter'], rewrite),
    columns: columnsOf(table).map((column) => ({
      ...mapExpressions(column, ['showIf', 'hideIf'], rewrite),
      field:
        (typeof column.field === 'string' && paths.get(column.field)) ||
        column.field,
    })),
  };
}

/** The email text with its placeholders reading the fields' new keys. */
export function renameInEmail(
  text: string,
  renamed: readonly TakenOverField[],
): string {
  const paths = new Map(
    renamed
      .filter(({ type }) => type === 'TEXT')
      .map(({ name, key }) => [name, /^\w+$/.test(key) ? key : `[${key}]`]),
  );

  return text.replace(
    /(registration\.customData\.)((?:\[[^\]]*\]|[^\s.[\]{}()|"'~=]+)(?:\.(?:\[[^\]]*\]|[^\s.[\]{}()|"'~=]+))*)/g,
    (match, prefix: string, path: string) => {
      const name = path.replace(/\[([^\]]*)\]/g, '$1');
      const to = paths.get(name);
      return to === undefined ? match : prefix + to;
    },
  );
}

/** Runs over the event's registrations, a batch at a time. */
async function eachRegistration(
  tx: Prisma.TransactionClient,
  eventId: string,
  run: (registration: { id: string; customData: unknown }) => unknown,
): Promise<void> {
  let after = '';

  for (;;) {
    const batch = await tx.registration.findMany({
      where: { eventId, id: { gt: after } },
      select: { id: true, customData: true },
      orderBy: { id: 'asc' },
      take: BATCH_SIZE,
    });
    for (const registration of batch) {
      await run(registration);
    }
    const last = batch.at(-1);
    if (!last) {
      return;
    }
    after = last.id;
  }
}

/** The event's custom files, each with the name its field had. */
async function storedFiles(tx: Prisma.TransactionClient, eventId: string) {
  const files = await tx.file.findMany({
    where: {
      registration: { eventId },
      field: { startsWith: FILE_SLOT_PREFIX },
    },
    select: { id: true, field: true },
  });

  return files.map(({ id, field }) => ({
    id,
    name: (field ?? '').slice(FILE_SLOT_PREFIX.length),
  }));
}

/**
 * Custom fields become internal fields (architecture/internal-fields.md, 7).
 * None is marked as sensitive, so each event that has some is asked to look
 * through them.
 */
export async function up(tx: Prisma.TransactionClient): Promise<void> {
  const events = await tx.event.findMany({ select: { id: true } });

  for (const { id: eventId } of events) {
    const stored = await tx.tableTemplate.findMany({
      where: { eventId },
      select: { id: true, data: true },
      orderBy: { id: 'asc' },
    });
    const templates: { id: string; data: JsonRecord }[] = [];
    for (const { id, data: before } of stored) {
      const data = withoutLegacyVariables(before);
      if (JSON.stringify(data) !== JSON.stringify(before)) {
        await tx.tableTemplate.update({
          where: { id },
          data: { data: data as Prisma.InputJsonObject },
        });
      }
      templates.push({ id, data });
    }
    const names = new Set<string>();
    await eachRegistration(tx, eventId, ({ customData }) => {
      Object.keys(storedValues(customData)).forEach((name) => names.add(name));
    });
    const files = await storedFiles(tx, eventId);

    const fields = fieldsOf(
      templates.map(({ data }) => data),
      { values: names, files: new Set(files.map(({ name }) => name)) },
    );

    const keyOf = (type: TakenOverField['type'], name: string) =>
      fields.find((field) => field.type === type && field.name === name)?.key ??
      name;
    await eachRegistration(tx, eventId, async ({ id, customData }) => {
      const values = Object.fromEntries(
        Object.entries(storedValues(customData)).map(([name, value]) => [
          keyOf('TEXT', name),
          value,
        ]),
      );
      if (
        isRecord(customData) &&
        JSON.stringify(values) !== JSON.stringify(customData)
      ) {
        await tx.registration.update({
          where: { id },
          data: { customData: values as Prisma.InputJsonObject },
        });
      }
    });

    if (fields.length === 0) {
      continue;
    }

    const renamed = fields.filter(({ name, key }) => name !== key);
    if (renamed.length > 0) {
      for (const { id, name } of files) {
        await tx.file.update({
          where: { id },
          data: { field: FILE_SLOT_PREFIX + keyOf('FILE', name) },
        });
      }
      for (const { id, data } of templates) {
        await tx.tableTemplate.update({
          where: { id },
          data: {
            data: renameInTable(data, renamed) as Prisma.InputJsonObject,
          },
        });
      }
      const emails = await tx.messageTemplate.findMany({
        where: { eventId },
        select: { id: true, subject: true, body: true },
      });
      for (const { id, subject, body } of emails) {
        await tx.messageTemplate.update({
          where: { id },
          data: {
            subject: renameInEmail(subject, renamed),
            body: renameInEmail(body, renamed),
          },
        });
      }
    }

    await tx.internalField.createMany({
      data: fields.map(({ key, type, label }) => ({
        id: ulid(),
        key,
        type,
        label,
        eventId,
      })),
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
