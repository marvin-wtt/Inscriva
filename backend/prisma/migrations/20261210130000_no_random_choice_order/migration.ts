import type { Prisma } from '#generated/prisma/client.js';

/**
 * Choices in random order render differently in the browser and on the
 * server, so the proof of what was shown couldn't be compared
 * (architecture/stale-forms.md). The editor no longer offers it; stored forms
 * fall back to the defined order.
 */
export function withoutRandomOrder(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(withoutRandomOrder);
  }
  if (!value || typeof value !== 'object') {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value)
      .filter(([key, item]) => !(key === 'choicesOrder' && item === 'random'))
      .map(([key, item]) => [key, withoutRandomOrder(item)]),
  );
}

export async function up(tx: Prisma.TransactionClient): Promise<void> {
  const events = await tx.event.findMany({ select: { id: true, form: true } });

  for (const event of events) {
    const before = JSON.stringify(event.form);
    if (!before.includes('"random"')) {
      continue;
    }

    const form = withoutRandomOrder(event.form);
    if (JSON.stringify(form) !== before) {
      await tx.event.update({
        where: { id: event.id },
        data: { form: form as typeof event.form },
      });
    }
  }
}
