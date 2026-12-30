import { injectable } from 'inversify';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import type { RoomUpdateData, Translatable } from '@inscriva/common/entities';
import { ulid } from '#utils/ulid';

// Bed positions in the planner follow this order. Beds get monotonic ULIDs,
// since the default generator doesn't order ids within one millisecond.
const roomsWithBeds = () =>
  models().Room.include('beds', (beds) => beds.orderBy((bed) => bed.id.asc()));

const newBeds = (count: number) =>
  Array.from({ length: count }, () => ({ id: ulid() }));

@injectable()
export class RoomService {
  async getRoomById(eventId: string, id: string) {
    return roomsWithBeds().where({ id, eventId }).first();
  }

  async queryRooms(eventId: string) {
    return roomsWithBeds()
      .where({ eventId })
      .orderBy([(room) => room.sortOrder.asc(), (room) => room.id.asc()])
      .all();
  }

  async createRoom(eventId: string, name: Translatable, capacity: number) {
    return roomsWithBeds().create({
      name,
      eventId,
      beds: (beds) => beds.create(newBeds(capacity)),
    });
  }

  async updateRoomById(roomId: string, data: RoomUpdateData) {
    const { capacity, ...fields } = data;

    return ormTransaction(async () => {
      if (capacity !== undefined) {
        await this.resizeRoom(roomId, capacity);
      }

      return found(
        await roomsWithBeds().where({ id: roomId }).updateFirst(fields),
      );
    });
  }

  // Grows with new beds, or shrinks by removing the last empty ones.
  private async resizeRoom(roomId: string, capacity: number) {
    const beds = await models()
      .Bed.select('id', 'registrationId')
      .where({ roomId })
      .orderBy((bed) => bed.id.asc())
      .all();
    const diff = capacity - beds.length;

    if (diff > 0) {
      await models().Bed.createAndCount(
        newBeds(diff).map((bed) => ({ ...bed, roomId })),
      );
      return;
    }
    if (diff === 0) {
      return;
    }

    const removeIds = beds
      .filter((bed) => bed.registrationId === null)
      .slice(diff)
      .map((bed) => bed.id);
    const conflict = () =>
      new ApiError(
        httpStatus.CONFLICT,
        'Not enough empty beds to reduce the room capacity',
      );
    if (removeIds.length < -diff) {
      throw conflict();
    }
    // Re-checks occupancy under lock, so a bed assigned concurrently survives
    // and the whole resize rolls back.
    const count = await models()
      .Bed.where((bed) => bed.id.in(removeIds))
      .where((bed) => bed.registrationId.isNull())
      .deleteAndCount();
    if (count < -diff) {
      throw conflict();
    }
  }

  async bulkUpdateRooms(
    eventId: string,
    rooms: {
      id: string;
      name?: Translatable;
      sortOrder?: number;
    }[],
  ) {
    return ormTransaction(async () => {
      const updated = [];
      for (const { id, name, sortOrder } of rooms) {
        const room = await roomsWithBeds()
          .where({ id, eventId })
          .updateFirst({ name, sortOrder });
        if (!room) {
          throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid room id');
        }
        updated.push(room);
      }
      return updated;
    });
  }

  async deleteRoomById(roomId: string) {
    found(await models().Room.where({ id: roomId }).deleteFirst());
  }
}
