import { BaseService } from '#core/base/BaseService';
import { lockUntilCommit } from '#core/database/lock';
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

  /**
   * Replaces the wishes the registration made; wishes made about it stay.
   * `nothingToLink` stores a single row without a partner instead.
   */
  async replacePreferences(
    eventId: string,
    fromRegistrationId: string,
    data: {
      registrationIds: string[];
      nothingToLink?: boolean | undefined;
      answersFingerprint?: string | null | undefined;
    },
  ) {
    const { registrationIds, nothingToLink, answersFingerprint = null } = data;

    return this.transaction(async (tx) => {
      const count = await tx.registration.count({
        where: { eventId, id: { in: registrationIds } },
      });
      if (count !== registrationIds.length) {
        throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid registration id');
      }

      const partners: (string | null)[] = nothingToLink
        ? [null]
        : registrationIds;

      await lockUntilCommit(tx, `roommate-preferences:${fromRegistrationId}`);
      await tx.roommatePreference.deleteMany({
        where: { fromRegistrationId },
      });
      await tx.roommatePreference.createMany({
        data: partners.map((toRegistrationId) => ({
          eventId,
          fromRegistrationId,
          toRegistrationId,
          answersFingerprint,
        })),
      });

      return tx.roommatePreference.findMany({
        where: { fromRegistrationId },
        orderBy: { id: 'asc' },
      });
    });
  }
}
