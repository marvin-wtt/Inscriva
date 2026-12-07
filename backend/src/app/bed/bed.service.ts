import { BaseService } from '#core/base/BaseService';
import { injectable } from 'inversify';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';

@injectable()
export class BedService extends BaseService {
  async getBedById(id: string, roomId: string) {
    return this.prisma.bed.findFirst({
      where: { id, roomId },
    });
  }

  async createBed(roomId: string, registrationId?: string) {
    return this.prisma.bed.create({
      data: {
        roomId,
        registrationId,
      },
    });
  }

  async updateBedById(id: string, registrationId: string | null) {
    return this.prisma.bed.update({
      where: { id },
      data: {
        registrationId,
      },
      include: {
        registration: true,
      },
    });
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

    return this.transaction(async (tx) => {
      const bed = await tx.bed.findUniqueOrThrow({ where: { id: bedId } });
      const other = await tx.bed.findFirst({
        where: { id: otherBedId, room: { eventId } },
      });
      if (!other) {
        throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid bed id');
      }

      await tx.bed.update({
        where: { id: bed.id },
        data: { registrationId: null },
      });
      await tx.bed.update({
        where: { id: other.id },
        data: { registrationId: bed.registrationId },
      });
      await tx.bed.update({
        where: { id: bed.id },
        data: { registrationId: other.registrationId },
      });

      return other.roomId;
    });
  }

  // Occupied beds are kept; unassign the person first.
  async deleteBedById(id: string) {
    const { count } = await this.prisma.bed.deleteMany({
      where: { id, registrationId: null },
    });
    if (count > 0) {
      return;
    }
    const bed = await this.prisma.bed.findUnique({ where: { id } });
    if (bed) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'An occupied bed cannot be removed',
      );
    }
    throw new ApiError(httpStatus.NOT_FOUND, 'Bed not found');
  }
}
