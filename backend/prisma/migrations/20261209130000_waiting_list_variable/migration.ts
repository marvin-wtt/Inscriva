import type { Prisma } from '#generated/prisma/client.js';

/**
 * `{event.freePlaces}` became `{event.waitingList}`: a count changed the form
 * with every registration (architecture/stale-forms.md). The checks forms
 * make of it are rewritten; anything else is logged, as it now reads nothing.
 */
const FULL = '({event.waitingList} = true)';
const NOT_FULL = '({event.waitingList} = false)';

const REWRITES: [RegExp, string][] = [
  // Legacy, with the answer for the group: `isWaitingList({event.freePlaces}, {country})`.
  [/isWaitingList\(\s*\{event\.freePlaces\}\s*(?:,\s*\{[^}]*\}\s*)?\)/g, FULL],
  [/\{event\.freePlaces\}\s*(?:<=\s*0|<\s*1|==?\s*0)(?![\d.])/g, FULL],
  [
    /\{event\.freePlaces\}\s*(?:>\s*0|>=\s*1|!=\s*0|<>\s*0)(?![\d.])/g,
    NOT_FULL,
  ],
];

const LEFT = /\{event\.freePlaces\}|isWaitingList\(/;

export function rewriteText(text: string): string {
  return REWRITES.reduce(
    (result, [pattern, replacement]) => result.replace(pattern, replacement),
    text,
  );
}

function rewrite(value: unknown): unknown {
  if (typeof value === 'string') {
    return rewriteText(value);
  }
  if (Array.isArray(value)) {
    return value.map(rewrite);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, rewrite(item)]),
    );
  }

  return value;
}

export async function up(tx: Prisma.TransactionClient): Promise<void> {
  const events = await tx.event.findMany({ select: { id: true, form: true } });

  for (const event of events) {
    const before = JSON.stringify(event.form);
    if (!LEFT.test(before)) {
      continue;
    }

    const form = rewrite(event.form);
    const after = JSON.stringify(form);
    if (LEFT.test(after)) {
      // The runner logs to the console: it runs without the app's config.
      console.warn(
        `Event ${event.id}: the form still reads the free places, which no longer resolve`,
      );
    }
    if (after !== before) {
      await tx.event.update({
        where: { id: event.id },
        data: { form: form as typeof event.form },
      });
    }
  }
}
