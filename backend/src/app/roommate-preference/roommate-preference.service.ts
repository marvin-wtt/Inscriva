import { BaseService } from '#core/base/BaseService';
import { injectable } from 'inversify';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';

@injectable()
export class RoommatePreferenceService extends BaseService {
  async queryPreferences(eventId: string) {
    return this.prisma.roommatePreference.findMany({
      where: { eventId },
      orderBy: { id: 'asc' },
    });
  }

  // Replaces the wishes the registration made; wishes made about it stay.
  async replacePreferences(
    eventId: string,
    fromRegistrationId: string,
    toRegistrationIds: string[],
  ) {
    return this.transaction(async (tx) => {
      const count = await tx.registration.count({
        where: { eventId, id: { in: toRegistrationIds } },
      });
      if (count !== toRegistrationIds.length) {
        throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid registration id');
      }

      await tx.roommatePreference.deleteMany({
        where: { fromRegistrationId },
      });
      await tx.roommatePreference.createMany({
        data: toRegistrationIds.map((toRegistrationId) => ({
          eventId,
          fromRegistrationId,
          toRegistrationId,
        })),
      });

      return tx.roommatePreference.findMany({
        where: { fromRegistrationId },
        orderBy: { id: 'asc' },
      });
    });
  }
}
