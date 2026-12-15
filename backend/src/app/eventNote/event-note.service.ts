import type {
  EventNoteCreateData,
  EventNoteUpdateData,
} from '@inscriva/common/entities';
import { Prisma as PrismaValues } from '#generated/prisma/client';
import { BaseService } from '#core/base/BaseService';
import { injectable } from 'inversify';

const NOTE_INCLUDE = { updatedBy: true } as const;

// No content is a database null, which Prisma takes only by name.
function withBody<T extends EventNoteUpdateData>({ body, ...data }: T) {
  return {
    ...data,
    ...(body !== undefined && { body: body ?? PrismaValues.DbNull }),
  };
}

@injectable()
export class EventNoteService extends BaseService {
  async getNoteById(eventId: string, id: string) {
    return this.prisma.eventNote.findFirst({
      where: { id, eventId },
      include: NOTE_INCLUDE,
    });
  }

  async queryNotes(eventId: string) {
    return this.prisma.eventNote.findMany({
      where: { eventId },
      orderBy: [{ pinned: 'desc' }, { createdAt: 'asc' }],
      include: NOTE_INCLUDE,
    });
  }

  async createNote(eventId: string, userId: string, data: EventNoteCreateData) {
    return this.prisma.eventNote.create({
      data: {
        ...withBody(data),
        title: data.title,
        eventId,
        updatedByUserId: userId,
      },
      include: NOTE_INCLUDE,
    });
  }

  async updateNoteById(id: string, userId: string, data: EventNoteUpdateData) {
    return this.prisma.eventNote.update({
      where: { id },
      data: { ...withBody(data), updatedByUserId: userId },
      include: NOTE_INCLUDE,
    });
  }

  async deleteNoteById(id: string) {
    await this.prisma.eventNote.delete({ where: { id } });
  }
}
