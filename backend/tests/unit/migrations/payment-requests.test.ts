import { describe, expect, it } from 'vitest';
import { missingPaymentTemplates } from '../../../prisma/migrations/20261224120000_payment_requests/migration.js';

const event = (
  countries: string[],
  messageTemplates: { trigger: string; group: string | null }[] = [],
) => ({ id: 'event', countries, messageTemplates });

const keys = (value: ReturnType<typeof event>) =>
  missingPaymentTemplates(value).map(
    ({ trigger, group }) => `${trigger}:${group}`,
  );

describe('data migration: payment_requests', () => {
  it('gives every group both emails in its language', () => {
    const templates = missingPaymentTemplates(event(['de', 'fr']));

    expect(templates).toHaveLength(4);
    expect(templates[0]).toMatchObject({
      eventId: 'event',
      trigger: 'payment_requested',
      group: 'de',
      subject: 'Zahlung für {{ event.name }}',
    });
    expect(templates[3]?.subject).toBe('Rappel de paiement – {{ event.name }}');
    for (const { body } of templates) {
      expect(body).toContain('{{ payment.instructions }}');
    }
  });

  it('keeps what an event already has, for one group or all', () => {
    expect(
      keys(
        event(
          ['de', 'fr'],
          [
            { trigger: 'payment_requested', group: 'de' },
            { trigger: 'payment_reminder', group: null },
          ],
        ),
      ),
    ).toEqual(['payment_requested:fr']);
  });
});
