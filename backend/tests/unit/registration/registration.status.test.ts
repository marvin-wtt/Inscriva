import { beforeEach, describe, expect, it, vi } from 'vitest';
import { modelMock } from '../utils/orm-mock.js';

const registrations = modelMock();

vi.mock('#core/database/orm.client', () => ({
  models: () => ({ Registration: registrations }),
}));

const { initialStatus } = await import('#app/registration/registration.status');

const taken = (count: number) => {
  registrations.aggregate.mockResolvedValue({ count });
};

beforeEach(() => {
  vi.clearAllMocks();
});

const event = {
  id: 'event',
  confirmationMode: 'AUTOMATIC' as const,
  maxParticipants: 10,
};
const participant = { role: 'participant', group: null, flagged: false };

describe('initialStatus', () => {
  it('waits for a manager under manual confirmation, without counting places', async () => {
    taken(0);

    await expect(
      initialStatus({ ...event, confirmationMode: 'MANUAL' }, participant),
    ).resolves.toBe('PENDING');
    expect(registrations.aggregate).not.toHaveBeenCalled();
  });

  it('waits for review when the proof wording differed', async () => {
    taken(0);

    await expect(
      initialStatus(event, { ...participant, flagged: true }),
    ).resolves.toBe('PENDING');
  });

  it('accepts staff even when the event is full', async () => {
    taken(10);

    await expect(
      initialStatus(event, { ...participant, role: 'counselor' }),
    ).resolves.toBe('ACCEPTED');
    expect(registrations.aggregate).not.toHaveBeenCalled();
  });

  it('accepts a participant while places are left', async () => {
    taken(9);

    await expect(initialStatus(event, participant)).resolves.toBe('ACCEPTED');
  });

  it('waitlists a participant once the event is full', async () => {
    taken(10);

    await expect(initialStatus(event, participant)).resolves.toBe('WAITLISTED');
  });
});
