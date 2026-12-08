import type { Prisma } from '#generated/prisma/client.js';

type Json = Prisma.JsonValue;
type JsonObject = Prisma.JsonObject;

// Frozen copies of the catalogue as of this migration.
const MERGED: Record<string, string> = {
  medication: 'health',
  guardian_contact: 'contact_persons',
  emergency_contact: 'contact_persons',
};

const PURPOSE_BASES: Record<string, readonly string[]> = {
  registration_administration: ['contract', 'public_task'],
  participant_communication: ['contract', 'public_task'],
  event_organisation: ['contract', 'public_task'],
  catering: ['contract', 'consent', 'public_task'],
  medical_care: ['contract', 'consent', 'public_task'],
  emergency_contact: [
    'vital_interests',
    'contract',
    'legitimate_interests',
    'public_task',
  ],
  payment_and_invoicing: ['contract', 'legal_obligation', 'public_task'],
  photo_documentation: ['legitimate_interests', 'consent', 'public_task'],
  photo_publication: ['consent'],
  transport: ['contract', 'consent', 'public_task'],
  insurance: ['contract', 'public_task'],
  newsletter: ['consent'],
  statutory_reporting: ['legal_obligation', 'public_task'],
};

const PRESET_BASIS: Record<string, string> = {
  registration_administration: 'contract',
  participant_communication: 'contract',
  event_organisation: 'contract',
  catering: 'contract',
  medical_care: 'contract',
  emergency_contact: 'vital_interests',
  payment_and_invoicing: 'contract',
  photo_documentation: 'legitimate_interests',
  photo_publication: 'consent',
  transport: 'contract',
  insurance: 'contract',
  newsletter: 'consent',
  statutory_reporting: 'legal_obligation',
};

const merged = (key: Json | undefined): Json | undefined =>
  typeof key === 'string' ? (MERGED[key] ?? key) : key;

function isObject(value: Json | undefined): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function objects(value: Json | undefined): JsonObject[] {
  return Array.isArray(value) ? value.filter(isObject) : [];
}

function unique(values: Json[]): Json[] {
  return [...new Set(values)];
}

// Forms: a question's tag, and what a consent covers, anywhere in the form.
function form(value: Json): Json {
  if (Array.isArray(value)) {
    return value.map(form);
  }
  if (!isObject(value)) {
    return value;
  }

  const element: JsonObject = Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, form(item ?? null)]),
  );
  if ('privacyCategory' in element) {
    element.privacyCategory = merged(element.privacyCategory) ?? null;
  }
  if (Array.isArray(element.privacyConsentFor)) {
    element.privacyConsentFor = unique(
      element.privacyConsentFor.map((key) => merged(key) ?? null),
    );
  }

  return element;
}

/**
 * Entries of merged keys become one entry of the new key, where the first of
 * them stood. The new key's own entry, then any with an Art. 9 basis, gives
 * its fields; it applies to all events if any of them did.
 */
function dataCategories(entries: JsonObject[]): JsonObject[] {
  const result = [...entries];
  for (const target of new Set(Object.values(MERGED))) {
    const matched = result.filter((entry) => merged(entry.key) === target);
    if (!matched.some((entry) => entry.key !== target)) {
      continue;
    }

    const base =
      matched.find((entry) => entry.key === target) ??
      matched.find((entry) => !!entry.specialCategoryBasis) ??
      matched[0]!;
    const withBasis = matched.find((entry) => !!entry.specialCategoryBasis);
    const entry: JsonObject = { ...base, key: target };
    if (!entry.specialCategoryBasis && withBasis) {
      entry.specialCategoryBasis = withBasis.specialCategoryBasis ?? null;
      if (withBasis.legalReference !== undefined) {
        entry.legalReference = withBasis.legalReference;
      }
    }
    if (matched.some((item) => item.allEvents === true)) {
      entry.allEvents = true;
    }

    const at = result.indexOf(matched[0]!);
    const rest = result.filter((item) => !matched.includes(item));
    rest.splice(at, 0, entry);
    result.splice(0, result.length, ...rest);
  }

  return result;
}

/**
 * A catalogue purpose on a basis it no longer offers takes its preset basis.
 * Returns the purposes that stopped resting on consent.
 */
function purposes(entries: JsonObject[]): {
  entries: JsonObject[];
  leftConsent: Set<string>;
} {
  const leftConsent = new Set<string>();
  const fixed = entries.map((entry) => {
    const key = typeof entry.key === 'string' ? entry.key : '';
    const offered = PURPOSE_BASES[key];
    const basis = entry.legalBasis;
    if (!offered || typeof basis !== 'string' || offered.includes(basis)) {
      return entry;
    }

    const preset = PRESET_BASIS[key]!;
    if (basis === 'consent') {
      leftConsent.add(key);
    }
    const { legitimateInterest, ...rest } = entry;
    return preset === 'legitimate_interests'
      ? { ...rest, legalBasis: preset, legitimateInterest }
      : { ...rest, legalBasis: preset };
  });

  return { entries: fixed, leftConsent };
}

// An exception bound to a consent the purpose no longer rests on keeps its
// period, or goes where it had none.
function retention(value: Json | undefined, leftConsent: Set<string>): Json {
  if (!isObject(value) || leftConsent.size === 0) {
    return value ?? null;
  }

  const exceptions = objects(value.exceptions).flatMap((exception) => {
    if (
      exception.until !== 'consent_withdrawn' ||
      typeof exception.scope !== 'string' ||
      !leftConsent.has(exception.scope)
    ) {
      return [exception];
    }
    if (typeof exception.months !== 'number') {
      return [];
    }
    const { until: _, ...rest } = exception;
    return [{ ...rest, until: 'period' }];
  });

  return { ...value, exceptions };
}

function organizationContent(content: Json): {
  content: Json;
  leftConsent: Set<string>;
} {
  if (!isObject(content)) {
    return { content, leftConsent: new Set() };
  }

  const result: JsonObject = { ...content };
  const fixed = purposes(objects(content.purposes));
  if (Array.isArray(content.purposes)) {
    result.purposes = fixed.entries;
  }
  if (Array.isArray(content.dataCategories)) {
    result.dataCategories = dataCategories(objects(content.dataCategories));
  }
  if ('retention' in content) {
    result.retention = retention(content.retention, fixed.leftConsent);
  }

  return { content: result, leftConsent: fixed.leftConsent };
}

/**
 * An event drops a merged key only where it dropped every key behind it that
 * its organization declared: otherwise the notice would hide data still asked.
 */
function exclusions(
  excluded: Json | undefined,
  organizationKeys: Set<string>,
): Json | undefined {
  if (!isObject(excluded) || !Array.isArray(excluded.dataCategories)) {
    return excluded;
  }

  const keys = excluded.dataCategories.filter(
    (key): key is string => typeof key === 'string',
  );
  const result = keys.filter((key) => merged(key) === key);
  for (const target of new Set(Object.values(MERGED))) {
    const declared = [...organizationKeys].filter(
      (key) => merged(key) === target,
    );
    if (
      declared.length > 0 &&
      declared.every((key) => keys.includes(key)) &&
      !result.includes(target)
    ) {
      result.push(target);
    }
  }

  return { ...excluded, dataCategories: result };
}

function eventAddendum(
  content: Json,
  organizationKeys: Set<string>,
  organizationLeftConsent: Set<string>,
): Json {
  if (!isObject(content)) {
    return content;
  }

  const result: JsonObject = { ...content };
  const fixed = purposes(objects(content.purposes));
  if (Array.isArray(content.purposes)) {
    result.purposes = fixed.entries;
  }
  if (Array.isArray(content.dataCategories)) {
    result.dataCategories = dataCategories(objects(content.dataCategories));
  }

  // Exceptions scoped to an organization purpose the event restates on
  // consent stay bound to it.
  const restatedConsent = new Set(
    fixed.entries
      .filter((entry) => entry.legalBasis === 'consent')
      .map((entry) => entry.key),
  );
  const leftConsent = new Set(
    [...organizationLeftConsent, ...fixed.leftConsent].filter(
      (key) => !restatedConsent.has(key),
    ),
  );
  if ('retention' in content) {
    result.retention = retention(content.retention, leftConsent);
  }
  if ('excluded' in content) {
    result.excluded = exclusions(content.excluded, organizationKeys) ?? null;
  }

  return result;
}

async function appendIfChanged(
  tx: Prisma.TransactionClient,
  latest: { scope: 'ORGANIZATION' | 'EVENT'; scopeId: string; version: number },
  before: Json,
  after: Json,
): Promise<void> {
  if (JSON.stringify(before) === JSON.stringify(after)) {
    return;
  }

  await tx.privacyNoticeVersion.create({
    data: {
      scope: latest.scope,
      scopeId: latest.scopeId,
      version: latest.version + 1,
      content: after as Prisma.InputJsonValue,
    },
  });
}

async function latestVersions(
  tx: Prisma.TransactionClient,
  scope: 'ORGANIZATION' | 'EVENT',
) {
  const versions = await tx.privacyNoticeVersion.findMany({
    where: { scope },
    orderBy: { version: 'desc' },
  });
  const latest = new Map<string, (typeof versions)[number]>();
  for (const version of versions) {
    if (!latest.has(version.scopeId)) {
      latest.set(version.scopeId, version);
    }
  }

  return latest;
}

/**
 * Merges `medication` into `health` and both contact keys into
 * `contact_persons`, and moves catalogue purposes onto a basis they offer.
 * Published notice versions are append-only proof, so a scope whose latest
 * version changes gets a new one.
 */
export async function up(tx: Prisma.TransactionClient): Promise<void> {
  const events = await tx.event.findMany({
    select: { id: true, form: true, organizationId: true },
  });

  for (const event of events) {
    const updated = form(event.form as Json);
    if (JSON.stringify(updated) !== JSON.stringify(event.form)) {
      await tx.event.update({
        where: { id: event.id },
        data: { form: updated as typeof event.form },
      });
    }
  }

  const organizationKeys = new Map<string, Set<string>>();
  const organizationLeftConsent = new Map<string, Set<string>>();
  for (const latest of (await latestVersions(tx, 'ORGANIZATION')).values()) {
    const before = latest.content as Json;
    organizationKeys.set(
      latest.scopeId,
      new Set(
        objects(isObject(before) ? before.dataCategories : null)
          .map((entry) => entry.key)
          .filter((key): key is string => typeof key === 'string'),
      ),
    );

    const { content, leftConsent } = organizationContent(before);
    organizationLeftConsent.set(latest.scopeId, leftConsent);
    await appendIfChanged(tx, latest, before, content);
  }

  const organizationOf = new Map(
    events.map((event) => [event.id, event.organizationId]),
  );
  for (const latest of (await latestVersions(tx, 'EVENT')).values()) {
    const organizationId = organizationOf.get(latest.scopeId) ?? '';
    const before = latest.content as Json;
    const after = eventAddendum(
      before,
      organizationKeys.get(organizationId) ?? new Set(),
      organizationLeftConsent.get(organizationId) ?? new Set(),
    );
    await appendIfChanged(tx, latest, before, after);
  }
}
