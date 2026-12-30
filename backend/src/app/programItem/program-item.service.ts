import type { ProgramItem } from '#generated/prisma/client';
import { found } from '#core/database/found';
import { models } from '#core/database/orm.client';
import { injectable } from 'inversify';

type ProgramItemUpdateDto = {
  [K in keyof Omit<ProgramItem, 'id' | 'eventId'>]?: ProgramItem[K] | undefined;
};
type ProgramItemCreateDto = ProgramItemUpdateDto & Pick<ProgramItem, 'title'>;

@injectable()
export class ProgramItemService {
  async getProgramItemById(eventId: string, id: string) {
    return models().ProgramItem.where({ id, eventId }).first();
  }

  async queryProgramItem(eventId: string) {
    return models()
      .ProgramItem.where({ eventId })
      .orderBy((item) => item.id.asc())
      .all();
  }

  /**
   * Items scheduled within `[from, to]` (inclusive `YYYY-MM-DD` bounds) and
   * matching `plan` — used by the public program endpoint, which (unlike
   * `queryProgramItem`) must never hand back items outside the released
   * window or an unreleased plan. Backlog items (`date: null`) are excluded by
   * the range filter, which is correct: they must never be publicly visible.
   */
  async queryProgramItemsInRange(
    eventId: string,
    range: { from: string; to: string; plan: 'a' | 'b' | 'both' },
  ) {
    return models()
      .ProgramItem.where({ eventId })
      .where((item) => item.date.gte(range.from))
      .where((item) => item.date.lte(range.to))
      .with(
        (items) =>
          range.plan !== 'both' &&
          items.where((item) => item.plan.in([range.plan, 'both'])),
      )
      .orderBy((item) => item.id.asc())
      .all();
  }

  async createProgramItem(eventId: string, data: ProgramItemCreateDto) {
    return models().ProgramItem.create({ ...data, eventId });
  }

  async updateProgramItemById(id: string, data: ProgramItemUpdateDto) {
    return found(await models().ProgramItem.where({ id }).updateFirst(data));
  }

  async deleteProgramItemById(id: string) {
    found(await models().ProgramItem.where({ id }).deleteFirst());
  }
}
