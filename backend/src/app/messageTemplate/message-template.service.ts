import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import { optionalFilters } from '@prisma/orm-postgres/orm-client';
import { inject, injectable } from 'inversify';
import { FileService } from '#app/file/file.service';
import { AuditService } from '#app/audit/audit.service';
import { messageTemplateAuditPolicy } from '#app/messageTemplate/message-template.audit';
import { sanitizeHtmlContent } from '#utils/sanitize';
import type { MessageTemplateWithFiles } from '#app/messageTemplate/message-template.resource';

interface MessageTemplateContent {
  subject: string;
  body: string;
  priority?: string | undefined;
  /** Files uploaded in this session, or already attached. */
  attachmentIds?: string[] | undefined;
}

const templates = () =>
  models().MessageTemplate.include('attachments', (files) =>
    files.orderBy((file) => file.id.asc()),
  );

@injectable()
export class MessageTemplateService {
  constructor(
    @inject(FileService) private readonly fileService: FileService,
    @inject(AuditService) private readonly audit: AuditService,
  ) {}

  async getMessageTemplateById(eventId: string, id: string) {
    return templates().where({ id, eventId }).first();
  }

  /** Not scoped to an event: for the file guard, which starts from a file. */
  async findMessageTemplate(id: string) {
    return templates().where({ id }).first();
  }

  async queryMessageTemplates(
    eventId: string,
  ): Promise<MessageTemplateWithFiles[]> {
    return templates()
      .where({ eventId })
      .orderBy((template) => template.id.asc())
      .all();
  }

  async getMessageTemplateByName(
    eventId: string,
    trigger: string,
    group?: string | null,
  ) {
    return templates()
      .where({ eventId, trigger })
      .with(optionalFilters({ group }))
      .first();
  }

  async createTemplate(
    eventId: string,
    data: MessageTemplateContent & {
      trigger: string;
      group?: string | null | undefined;
    },
    fileFieldId: string,
  ) {
    return ormTransaction(async () => {
      const { id } = await models().MessageTemplate.create({
        trigger: data.trigger,
        group: data.group,
        subject: data.subject,
        body: sanitizeHtmlContent(data.body),
        priority: data.priority,
        eventId,
      });
      await this.fileService.assignUploads(
        'messageTemplateId',
        id,
        data.attachmentIds ?? [],
        fileFieldId,
      );
      const template = found(await templates().where({ id }).first());

      await this.audit.created(messageTemplateAuditPolicy, template);

      return template;
    });
  }

  async updateMessageTemplate(
    id: string,
    eventId: string,
    data: {
      [K in keyof MessageTemplateContent]?:
        MessageTemplateContent[K] | undefined;
    } & { paused?: boolean | undefined },
    sessionId: string,
  ) {
    const fileIds = data.attachmentIds;

    return ormTransaction(async () => {
      const before = found(await templates().where({ id, eventId }).first());

      // Left out, the attachments stay: pausing alone must not drop them.
      if (fileIds) {
        await this.fileService.syncUploads(
          'messageTemplateId',
          id,
          fileIds,
          sessionId,
        );
      }

      const after = found(
        await templates()
          .where({ id, eventId })
          .updateFirst({
            subject: data.subject,
            body:
              data.body !== undefined
                ? sanitizeHtmlContent(data.body)
                : undefined,
            priority: data.priority,
            paused: data.paused,
          }),
      );

      await this.audit.updated(messageTemplateAuditPolicy, before, after);

      return after;
    });
  }

  async deleteMessageTemplateById(id: string, eventId: string) {
    return ormTransaction(async () => {
      const deleted = found(
        await models().MessageTemplate.where({ id, eventId }).deleteFirst(),
      );

      await this.audit.deleted(messageTemplateAuditPolicy, deleted);

      return deleted;
    });
  }
}
