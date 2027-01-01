import { injectable } from 'inversify';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';
import type {
  ChoreCreateData,
  ChoreSlotData,
  ChoreUpdateData,
} from '@inscriva/common/entities';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';

const chores = () =>
  models().Chore.include('slots', (slots) =>
    slots.orderBy((slot) => slot.sortOrder.asc()),
  );

@injectable()
export class ChoreService {
  async getChoreById(eventId: string, id: string) {
    return chores().where({ id, eventId }).first();
  }

  async queryChores(eventId: string) {
    return chores()
      .where({ eventId })
      .orderBy([(chore) => chore.sortOrder.asc(), (chore) => chore.id.asc()])
      .all();
  }

  async createChore(eventId: string, data: ChoreCreateData) {
    const { slots = [], ...rest } = data;

    return chores().create({
      ...rest,
      eventId,
      // An empty list is refused.
      ...(slots.length > 0 && {
        slots: (relation) => relation.create(slots.map(toSlotRow)),
      }),
    });
  }

  async updateChoreById(id: string, data: ChoreUpdateData) {
    const { slots, ...rest } = data;

    return ormTransaction(async () => {
      if (slots !== undefined) {
        await syncSlots(id, slots);
      }

      return found(await chores().where({ id }).updateFirst(rest));
    });
  }

  async deleteChoreById(id: string) {
    found(await models().Chore.where({ id }).deleteFirst());
  }
}

function toSlotRow(slot: ChoreSlotData, index: number) {
  return {
    name: slot.name,
    headcount: slot.headcount ?? null,
    supervisorCount: slot.supervisorCount ?? null,
    effort: slot.effort ?? null,
    sortOrder: index,
  };
}

// Slots missing from the list are deleted — unless duties still use them.
async function syncSlots(choreId: string, slots: ChoreSlotData[]) {
  const existing = await models()
    .ChoreSlot.where({ choreId })
    .include('assignments', (assignments) => assignments.count())
    .all();
  const keptIds = new Set(slots.flatMap((slot) => (slot.id ? [slot.id] : [])));

  const removed = existing.filter((slot) => !keptIds.has(slot.id));
  if (removed.some((slot) => slot.assignments > 0)) {
    throw new ApiError(
      httpStatus.CONFLICT,
      'A slot that is still used by duties cannot be removed',
    );
  }
  await models()
    .ChoreSlot.where((slot) => slot.id.in(removed.map(({ id }) => id)))
    .deleteAndCount();

  const existingIds = new Set<string>(existing.map((slot) => slot.id));
  for (const [index, slot] of slots.entries()) {
    const row = toSlotRow(slot, index);
    if (slot.id && existingIds.has(slot.id)) {
      found(await models().ChoreSlot.where({ id: slot.id }).updateFirst(row));
    } else {
      await models().ChoreSlot.create({ ...row, choreId });
    }
  }
}
