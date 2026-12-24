import { describe, expect, it } from 'vitest';
import type { EventDetails, MessageTemplate } from '@inscriva/common/entities';
import { brokenEmails } from './brokenEmails';

const event = {
  form: { elements: [{ type: 'text', name: 'stop' }] },
  countries: ['de'],
  confirmationMode: 'AUTOMATIC',
} as unknown as EventDetails;

function template(overrides: Partial<MessageTemplate> = {}): MessageTemplate {
  return {
    id: '1',
    trigger: 'registration_confirmed',
    group: 'de',
    subject: 'Hi',
    body: '{{ registration.data.gone }}',
    paused: false,
    ...overrides,
  } as MessageTemplate;
}

describe('brokenEmails', () => {
  it('lists emails referring to something the form lacks', () => {
    const broken = template();
    const fine = template({ id: '2', body: '{{ registration.data.stop }}' });

    expect(brokenEmails([broken, fine], event)).toEqual([broken]);
  });

  it('leaves out emails that are never sent', () => {
    expect(
      brokenEmails(
        [
          template({ paused: true }),
          template({ group: 'fr' }),
          // Not listed on the emails page, so nobody could fix it.
          template({ group: null }),
          template({ trigger: 'registration_submitted' }),
        ],
        event,
      ),
    ).toEqual([]);
  });

  it('counts the submission email under manual confirmation', () => {
    expect(
      brokenEmails([template({ trigger: 'registration_submitted' })], {
        ...event,
        confirmationMode: 'MANUAL',
      }),
    ).toHaveLength(1);
  });
});
