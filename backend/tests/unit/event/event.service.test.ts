import { describe, expect, it, vi } from 'vitest';
import { modelMock } from '../utils/orm-mock.js';

const events = modelMock();

vi.mock('#core/database/orm.client', () => ({
  models: () => ({ Event: events }),
}));

const { EventService } = await import('#app/event/event.service');

const service = new EventService({} as never, {} as never);

describe('EventService.isOrganizationVerified', () => {
  it('is true when the event of a verified organization is found', async () => {
    events.first.mockResolvedValueOnce({ id: 'event-1' });

    await expect(service.isOrganizationVerified('event-1')).resolves.toBe(true);
    expect(events.where).toHaveBeenCalledWith({ id: 'event-1' });
  });

  it('is false when none is', async () => {
    events.first.mockResolvedValueOnce(null);

    await expect(service.isOrganizationVerified('event-1')).resolves.toBe(
      false,
    );
  });
});
