import { models, ormTransaction } from '#core/database/orm.client';
import { injectable } from 'inversify';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';

@injectable()
export class RoommatePreferenceService {
  async queryPreferences(eventId: string) {
    return models()
      .RoommatePreference.where({ eventId })
      .orderBy((preference) => preference.id.asc())
      .all();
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

    return ormTransaction(async () => {
      const { count } = await models()
        .Registration.where({ eventId })
        .where((registration) => registration.id.in(registrationIds))
        .aggregate((registration) => ({ count: registration.count() }));
      if (count !== registrationIds.length) {
        throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid registration id');
      }

      const partners: (string | null)[] = nothingToLink
        ? [null]
        : registrationIds;

      const own = models().RoommatePreference.where({ fromRegistrationId });
      await own.deleteAndCount();
      if (partners.length > 0) {
        await models().RoommatePreference.createAndCount(
          partners.map((toRegistrationId) => ({
            eventId,
            fromRegistrationId,
            toRegistrationId,
            answersFingerprint,
          })),
        );
      }

      return own.orderBy((preference) => preference.id.asc()).all();
    });
  }
}
