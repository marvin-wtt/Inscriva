import httpStatus from 'http-status';
import { type PerGroup, PARTICIPANT_ROLE } from '@inscriva/common/entities';
import { optionalFilters, or } from '@prisma/orm-postgres/orm-client';
import { type ModelRow, models } from '#core/database/orm.client';
import ApiError from '#core/router/ApiError';

/**
 * A filter for participants' registrations, as `isParticipant` decides for
 * one. Only they count against the event's places; staff never fill it.
 */
export const participantsOnly = ({ role }: ModelRow<'Registration'>) =>
  or(role.eq(PARTICIPANT_ROLE), role.isNull(), role.eq(''));

/**
 * Whether the event (or, with a limit per group, the group) has no place
 * left. Waitlisted registrations count: they hold their turn.
 */
export async function isFull(
  event: { id: string; maxParticipants: PerGroup<number> },
  group: string | null,
): Promise<boolean> {
  const limit = event.maxParticipants;
  if (typeof limit === 'number') {
    const taken = await placesTaken(event.id);
    return taken >= limit;
  }

  if (!group || !(group in limit)) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid or missing group');
  }
  const taken = await placesTaken(event.id, group);

  return taken >= limit[group];
}

async function placesTaken(eventId: string, group?: string): Promise<number> {
  const { count } = await models()
    .Registration.where({ eventId })
    .where(participantsOnly)
    .with(optionalFilters({ group }))
    .aggregate((registrations) => ({ count: registrations.count() }));

  return count;
}
