import { describe, expect, it } from 'vitest';
import { formVersionOf } from '#app/event/event.form-version';
import type { EventWithFreePlaces } from '#app/event/event.types';

const event = (overrides: Partial<EventWithFreePlaces> = {}) =>
  ({
    id: 'event-1',
    form: { elements: [{ type: 'text', name: 'first_name' }] },
    price: 12000,
    currency: 'EUR',
    freePlaces: 10,
    ...overrides,
  }) as EventWithFreePlaces;

describe('formVersionOf', () => {
  it('changes with the form and with what it shows', () => {
    const version = formVersionOf(event());

    expect(formVersionOf(event({ form: { elements: [] } as never }))).not.toBe(
      version,
    );
    expect(formVersionOf(event({ price: 15000 }))).not.toBe(version);
  });

  it('changes when a group fills up, not with every registration', () => {
    const version = formVersionOf(event({ freePlaces: 10 }));

    expect(formVersionOf(event({ freePlaces: 9 }))).toBe(version);
    expect(formVersionOf(event({ freePlaces: 0 }))).not.toBe(version);
  });
});
