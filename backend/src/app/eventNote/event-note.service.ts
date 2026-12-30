import type {
  EventNoteCreateData,
  EventNoteUpdateData,
} from '@inscriva/common/entities';
import { found } from '#core/database/found';
import { models } from '#core/database/orm.client';
import { injectable } from 'inversify';

const notes = () => models().EventNote.include('updatedBy');

@injectable()
export class EventNoteService {
  async getNoteById(eventId: string, id: string) {
    return notes().where({ id, eventId }).first();
  }

  async queryNotes(eventId: string) {
    return notes()
      .where({ eventId })
      .orderBy([
        // Prisma can't sort by a boolean.
        (note, { fns }) =>
          fns.raw`${note.pinned}::int`.returns('pg/int4@1').desc(),
        (note) => note.createdAt.asc(),
      ])
      .all();
  }

  async createNote(eventId: string, userId: string, data: EventNoteCreateData) {
    return notes().create({ ...data, eventId, updatedByUserId: userId });
  }

  async updateNoteById(id: string, userId: string, data: EventNoteUpdateData) {
    return found(
      await notes()
        .where({ id })
        .updateFirst({ ...data, updatedByUserId: userId }),
    );
  }

  async deleteNoteById(id: string) {
    found(await models().EventNote.where({ id }).deleteFirst());
  }
}
