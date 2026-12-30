import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import { injectable } from 'inversify';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';

@injectable()
export class BedService {
  async getBedById(id: string, roomId: string) {
    return models().Bed.where({ id, roomId }).first();
  }

  async createBed(roomId: string, registrationId?: string) {
    return models().Bed.create({ roomId, registrationId });
  }

  async updateBedById(id: string, registrationId: string | null) {
    return found(
      await models()
        .Bed.where({ id })
        .include('registration')
        .updateFirst({ registrationId }),
    );
  }

  /**
   * Exchanges who sleeps in two beds of the event in one step: each person
   * may only hold one bed, so a swap through two updates would have to leave
   * someone without one in between. Returns the other bed's room.
   */
  async swapBeds(eventId: string, bedId: string, otherBedId: string) {
    if (bedId === otherBedId) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        'A bed cannot swap with itself',
      );
    }

    return ormTransaction(async () => {
      const bed = found(await models().Bed.where({ id: bedId }).first());
      const other = await models()
        .Bed.where({ id: otherBedId })
        .where((row) => row.room.some({ eventId }))
        .first();
      if (!other) {
        throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid bed id');
      }

      const assign = async (id: string, registrationId: string | null) =>
        found(await models().Bed.where({ id }).updateFirst({ registrationId }));
      await assign(bed.id, null);
      await assign(other.id, bed.registrationId);
      await assign(bed.id, other.registrationId);

      return other.roomId;
    });
  }

  // Occupied beds are kept; unassign the person first.
  async deleteBedById(id: string) {
    const count = await models()
      .Bed.where({ id, registrationId: null })
      .deleteAndCount();
    if (count > 0) {
      return;
    }
    const bed = await models().Bed.first({ id });
    if (bed) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'An occupied bed cannot be removed',
      );
    }
    throw new ApiError(httpStatus.NOT_FOUND, 'Bed not found');
  }
}
