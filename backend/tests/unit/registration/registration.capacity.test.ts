import { beforeEach, describe, expect, it, vi } from 'vitest';
import { modelMock } from '../utils/orm-mock.js';

const registrations = modelMock();

vi.mock('#core/database/orm.client', () => ({
  models: () => ({ Registration: registrations }),
}));

const { isFull } = await import('#app/registration/registration.capacity');

const taken = (count: number) => {
  registrations.aggregate.mockResolvedValue({ count });
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('isFull', () => {
  it('compares a single limit with every place taken', async () => {
    taken(10);

    await expect(
      isFull({ id: 'event', maxParticipants: 10 }, null),
    ).resolves.toBe(true);
    expect(registrations.where).toHaveBeenCalledWith({ eventId: 'event' });
  });

  it('leaves room below the limit', async () => {
    taken(9);

    await expect(
      isFull({ id: 'event', maxParticipants: 10 }, null),
    ).resolves.toBe(false);
  });

  it('holds the group against its own limit', async () => {
    taken(5);
    const event = { id: 'event', maxParticipants: { de: 5, fr: 8 } };

    await expect(isFull(event, 'fr')).resolves.toBe(false);
    await expect(isFull(event, 'de')).resolves.toBe(true);
  });

  it('refuses a group without a limit of its own', async () => {
    taken(0);

    await expect(
      isFull({ id: 'event', maxParticipants: { de: 5 } }, 'fr'),
    ).rejects.toThrow('Invalid or missing group');
    await expect(
      isFull({ id: 'event', maxParticipants: { de: 5 } }, null),
    ).rejects.toThrow('Invalid or missing group');
  });
});
