import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import { inject, injectable } from 'inversify';
import { FileService } from '#app/file/file.service.js';
import { AuditService } from '#app/audit/audit.service';
import { messageAuditSubject } from '#app/message/message.audit';
import { sanitizeHtmlContent } from '#utils/sanitize';
import type { MessageWithFiles } from '#app/message/message.resource';

const messages = () =>
  models()
    .Message.include('attachments')
    .include('sentBy', (user) => user.select('id', 'name'))
    .include('deliveries', (deliveries) =>
      deliveries.select('registrationId', 'to', 'bouncedAt', 'bounceReason'),
    );

export interface MessageContent {
  subject: string;
  body: string;
  priority?: string | undefined;
  replyTo?: string | undefined;
}

/**
 * A message as it is stored, and therefore as it is sent. Previews go through
 * the same step, so they can't drift from what recipients get.
 */
export function prepareMessageContent(content: MessageContent): MessageContent {
  return {
    subject: content.subject,
    body: sanitizeHtmlContent(content.body),
    priority: content.priority,
    replyTo: content.replyTo,
  };
}

@injectable()
export class MessageService {
  constructor(
    @inject(FileService) private readonly fileService: FileService,
    @inject(AuditService) private readonly audit: AuditService,
  ) {}

  async queryMessages(eventId: string): Promise<MessageWithFiles[]> {
    return messages()
      .where({ eventId })
      .orderBy((message) => message.createdAt.desc())
      .all();
  }

  async getMessageById(
    eventId: string,
    id: string,
  ): Promise<MessageWithFiles | null> {
    return messages().where({ id, eventId }).first();
  }

  // Resolves a message by id alone (no event scope) so the file guard can
  // derive the owning event from the returned `eventId`.
  async findMessageById(id: string) {
    return models().Message.where({ id }).include('attachments').first();
  }

  async createMessage(
    eventId: string,
    userId: string,
    data: {
      subject: string;
      body: string;
      priority?: string | undefined;
      replyTo?: string | undefined;
      attachmentIds?: string[] | undefined;
      recipientCount: number;
    },
    fileFieldId: string,
  ) {
    return ormTransaction(async () => {
      const { id } = await models().Message.create({
        ...prepareMessageContent(data),
        eventId,
        sentByUserId: userId,
      });
      await this.fileService.assignUploads(
        'messageId',
        id,
        data.attachmentIds ?? [],
        fileFieldId,
      );
      const message = found(
        await models()
          .Message.where({ id })
          .include('attachments')
          .include('sentBy', (user) => user.select('id', 'name'))
          .first(),
      );

      await this.audit.recordFor(messageAuditSubject, 'sent', message, {
        details: { values: { recipients: data.recipientCount } },
      });

      return message;
    });
  }

  async getSubjectsByIds(
    eventId: string,
    ids: string[],
  ): Promise<Map<string, string>> {
    const rows = await models()
      .Message.select('id', 'subject')
      .where({ eventId })
      .where((message) => message.id.in(ids))
      .all();

    return new Map(rows.map(({ id, subject }) => [id, subject]));
  }

  async deleteMessageById(id: string, eventId: string) {
    return ormTransaction(async () => {
      const deleted = found(
        await models().Message.where({ id, eventId }).deleteFirst(),
      );

      await this.audit.deleted(messageAuditSubject, deleted);

      return deleted;
    });
  }
}
