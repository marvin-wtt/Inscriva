import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mock } from 'vitest-mock-extended';
import { modelMock } from '../utils/orm-mock.js';
import type { FileService } from '#app/file/file.service';
import type { Registration } from '#app/registration/registration.types';

const deliveries = modelMock();

vi.mock('#core/database/orm.client', () => ({
  models: () => ({ MessageDelivery: deliveries }),
  ormTransaction: (fn: () => Promise<unknown>) => fn(),
}));

const { MessageDeliveryService } =
  await import('#app/messageDelivery/message-delivery.service');

const registration = { id: 'registration-1' } as Registration;
const content = { subject: 'Hi', body: 'Body', priority: 'normal' };
// What Postgres reports for a row whose parent is gone.
const parentGone = Object.assign(new Error('violates foreign key'), {
  sqlState: '23503',
});

const fileService = mock<FileService>();
const service = new MessageDeliveryService(fileService);

beforeEach(() => {
  vi.clearAllMocks();
  deliveries.create.mockReset();
});

describe('MessageDeliveryService.createDelivery', () => {
  it('links the delivery to its source while that exists', async () => {
    deliveries.create.mockResolvedValueOnce({ id: 'delivery-1' });

    await service.createDelivery(
      registration,
      { kind: 'message', id: 'message-1', attachments: [] },
      content,
    );

    expect(deliveries.create).toHaveBeenCalledExactlyOnceWith({
      ...content,
      registrationId: registration.id,
      messageId: 'message-1',
    });
    expect(fileService.copyFilesTo).toHaveBeenCalledWith(
      'messageDeliveryId',
      'delivery-1',
      [],
    );
  });

  it.each([
    ['message', 'messageId'],
    ['template', 'templateId'],
  ] as const)(
    'keeps the delivery of a %s deleted in the meantime',
    async (kind, field) => {
      deliveries.create
        .mockRejectedValueOnce(parentGone)
        .mockResolvedValueOnce({ id: 'delivery-1' });

      const result = await service.createDelivery(
        registration,
        { kind, id: 'deleted', attachments: [] },
        content,
      );

      expect(result).toEqual({ id: 'delivery-1' });
      expect(deliveries.create).toHaveBeenCalledTimes(2);
      expect(deliveries.create).toHaveBeenLastCalledWith({
        ...content,
        registrationId: registration.id,
        [field]: null,
      });
    },
  );

  it('re-throws errors unrelated to a missing parent record', async () => {
    const otherError = new Error('connection lost');
    deliveries.create.mockRejectedValueOnce(otherError);

    await expect(
      service.createDelivery(
        registration,
        { kind: 'message', id: 'message-1', attachments: [] },
        content,
      ),
    ).rejects.toThrow(otherError);
    expect(deliveries.create).toHaveBeenCalledOnce();
  });
});

describe('MessageDeliveryService.markBounced', () => {
  it('marks the delivery bounced when it exists and is not already bounced', async () => {
    deliveries.updateAndCount.mockResolvedValueOnce(1);
    deliveries.first.mockResolvedValueOnce({ id: 'delivery-1' });

    const result = await service.markBounced('delivery-1', 'rejected');

    expect(deliveries.where).toHaveBeenCalledWith({
      id: 'delivery-1',
      bouncedAt: null,
    });
    expect(deliveries.updateAndCount).toHaveBeenCalledWith({
      bouncedAt: expect.any(Date),
      bounceReason: 'rejected',
    });
    expect(result).toEqual({ id: 'delivery-1' });
  });

  it('is idempotent: returns null when already bounced', async () => {
    deliveries.updateAndCount.mockResolvedValueOnce(0);

    await expect(
      service.markBounced('delivery-1', 'rejected'),
    ).resolves.toBeNull();
    expect(deliveries.first).not.toHaveBeenCalled();
  });
});

describe('MessageDeliveryService.markBouncedByCorrelationId', () => {
  it('returns null when no delivery matches the correlation id', async () => {
    deliveries.first.mockResolvedValueOnce(null);

    await expect(
      service.markBouncedByCorrelationId('unknown@example.com', 'failed'),
    ).resolves.toBeNull();
    expect(deliveries.updateAndCount).not.toHaveBeenCalled();
  });

  it('marks the matching delivery bounced', async () => {
    deliveries.first.mockResolvedValue({ id: 'delivery-1' });
    deliveries.updateAndCount.mockResolvedValueOnce(1);

    const result = await service.markBouncedByCorrelationId(
      'abc123@example.com',
      'failed',
    );

    expect(deliveries.where).toHaveBeenCalledWith({
      bounceCorrelationId: 'abc123@example.com',
    });
    expect(result).toEqual({ id: 'delivery-1' });
  });
});
