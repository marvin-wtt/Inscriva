import type { Translatable } from '@inscriva/common/entities';
import { Prisma } from '#generated/prisma/client';
import { BaseService } from '#core/base/BaseService';
import { injectable } from 'inversify';

type NullableTranslation = Translatable | null | undefined;

interface ProgramItemUpdateDto extends Omit<
  Prisma.ProgramItemUpdateInput,
  'id' | 'description' | 'notes' | 'location'
> {
  description: NullableTranslation;
  notes: NullableTranslation;
  location: NullableTranslation;
}

@injectable()
export class ProgramItemService extends BaseService {
  async getProgramItemById(eventId: string, id: string) {
    return this.prisma.programItem.findFirst({
      where: { id, eventId },
    });
  }

  async queryProgramItem(eventId: string) {
    return this.prisma.programItem.findMany({
      where: { eventId },
      orderBy: { id: 'asc' },
    });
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
    return this.prisma.programItem.findMany({
      where: {
        eventId,
        date: { gte: range.from, lte: range.to },
        ...(range.plan !== 'both'
          ? { OR: [{ plan: range.plan }, { plan: 'both' }] }
          : {}),
      },
      orderBy: { id: 'asc' },
    });
  }

  async createProgramItem(
    eventId: string,
    data: Omit<Prisma.ProgramItemCreateInput, 'id' | 'event'>,
  ) {
    return this.prisma.programItem.create({
      data: {
        eventId,
        ...data,
      },
    });
  }

  async updateProgramItemById(id: string, data: ProgramItemUpdateDto) {
    return this.prisma.programItem.update({
      where: { id },
      data: {
        ...data,
        location: data.location === null ? Prisma.JsonNull : data.location,
        description:
          data.description === null ? Prisma.JsonNull : data.description,
        notes: data.notes === null ? Prisma.JsonNull : data.notes,
      },
    });
  }

  async deleteProgramItemById(id: string) {
    await this.prisma.programItem.delete({ where: { id } });
  }
}
