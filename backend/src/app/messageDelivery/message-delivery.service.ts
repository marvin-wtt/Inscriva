import type { Registration } from '#app/registration/registration.types';
import type { File, MessageDelivery } from '#generated/prisma/client.js';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import { isForeignKeyViolation } from '#core/database/errors';
import { inject, injectable } from 'inversify';
import { FileService } from '#app/file/file.service';

export interface DeliverySource {
  kind: 'message' | 'template';
  id: string;
  attachments: File[];
}

/** An email as it was rendered. */
type DeliveryContent = Pick<MessageDelivery, 'subject' | 'body'> &
  Partial<
    Pick<
      MessageDelivery,
      | 'batchId'
      | 'to'
      | 'cc'
      | 'bcc'
      | 'replyTo'
      | 'priority'
      | 'bounceCorrelationId'
    >
  >;

@injectable()
export class MessageDeliveryService {
  constructor(@inject(FileService) private readonly fileService: FileService) {}

  async createDelivery(
    registration: Registration,
    source: DeliverySource,
    data: DeliveryContent,
  ) {
    try {
      return await this.storeDelivery(registration.id, source, data, source.id);
    } catch (err) {
      // The source Message/MessageTemplate can be deleted between enqueueing
      // this delivery and it actually being sent. The delivery is still
      // valid — just record it without the (now-gone) parent relation.
      if (isForeignKeyViolation(err)) {
        return this.storeDelivery(registration.id, source, data, null);
      }

      throw err;
    }
  }

  private async storeDelivery(
    registrationId: string,
    source: DeliverySource,
    data: DeliveryContent,
    sourceId: string | null,
  ) {
    return ormTransaction(async () => {
      const delivery = await models().MessageDelivery.create({
        ...data,
        registrationId,
        [source.kind === 'message' ? 'messageId' : 'templateId']: sourceId,
      });
      await this.fileService.copyFilesTo(
        'messageDeliveryId',
        delivery.id,
        source.attachments,
      );

      return delivery;
    });
  }

  /** Every email rendered for a registration, newest first, with its source. */
  async getDeliveriesForRegistration(registrationId: string) {
    return models()
      .MessageDelivery.where({ registrationId })
      .include('attachments')
      .include('template', (template) => template.select('trigger'))
      .include('message', (message) =>
        message
          .select('id')
          .include('sentBy', (user) => user.select('id', 'name')),
      )
      .orderBy((delivery) => delivery.createdAt.desc())
      .all();
  }

  async getDeliveryForRegistration(registrationId: string, id: string) {
    return models().MessageDelivery.where({ id, registrationId }).first();
  }

  async getDeliveryWithEventById(id: string) {
    return (
      models()
        .MessageDelivery.where({ id })
        // `eventId` lives on the registration row directly — no event JOIN needed.
        .include('registration', (row) => row.select('eventId'))
        .include('attachments')
        .first()
    );
  }

  /**
   * Idempotent: an already-bounced delivery is left alone so a duplicate
   * report never re-fires bounce handling. Returns `null` when there was
   * nothing to do — unknown id, or already bounced.
   */
  async markBounced(
    id: string,
    reason: string,
  ): Promise<MessageDelivery | null> {
    const count = await models()
      .MessageDelivery.where({ id, bouncedAt: null })
      .updateAndCount({ bouncedAt: new Date(), bounceReason: reason });

    if (count === 0) {
      return null;
    }

    return found(await models().MessageDelivery.where({ id }).first());
  }

  async markBouncedByCorrelationId(
    bounceCorrelationId: string,
    reason: string,
  ): Promise<MessageDelivery | null> {
    const delivery = await models()
      .MessageDelivery.where({ bounceCorrelationId })
      .first();
    if (!delivery) {
      return null;
    }

    return this.markBounced(delivery.id, reason);
  }
}
