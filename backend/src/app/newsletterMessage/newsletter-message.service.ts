import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import { inject, injectable } from 'inversify';
import { FileService } from '#app/file/file.service';

const messages = () =>
  models().NewsletterMessage.include('sentBy', (user) =>
    user.select('id', 'name'),
  );

@injectable()
export class NewsletterMessageService {
  constructor(@inject(FileService) private readonly fileService: FileService) {}

  async getMessages(newsletterId: string) {
    return messages()
      .where({ newsletterId })
      .orderBy((message) => message.sentAt.desc())
      .all();
  }

  async getMessageById(newsletterId: string, id: string) {
    return messages().where({ id, newsletterId }).first();
  }

  async storeMessage(
    newsletterId: string,
    data: {
      subject: string;
      body: string;
      recipientCount: number;
      sentByUserId?: string;
      attachmentIds?: string[];
      sessionId: string;
    },
  ) {
    const { attachmentIds = [], sessionId, ...message } = data;

    return ormTransaction(async () => {
      const { id } = await models().NewsletterMessage.create({
        ...message,
        newsletterId,
      });
      await this.fileService.assignUploads(
        'newsletterMessageId',
        id,
        attachmentIds,
        sessionId,
      );

      return found(
        await messages()
          .where({ id })
          .include('attachments', (files) =>
            files.orderBy((file) => file.id.asc()),
          )
          .first(),
      );
    });
  }

  async deleteMessage(id: string) {
    return found(await models().NewsletterMessage.where({ id }).deleteFirst());
  }
}
