import type { Event } from '#core/database/models';
import { models } from '#core/database/orm.client';

/**
 * A few wishes between the people the room seeder placed, one per state the
 * planner shows: a mutual pair in the same room, a wish across two rooms and
 * one the gender filter rules out. Run after the room seeder.
 */
export class RoommatePreferenceSeeder {
  constructor(private event: Event) {}

  async seed(): Promise<void> {
    const rooms = await models()
      .Room.where({ eventId: this.event.id })
      .orderBy((room) => room.sortOrder.asc())
      .include('beds', (beds) =>
        beds
          .where((bed) => bed.registrationId.isNotNull())
          .orderBy((bed) => bed.id.asc()),
      )
      .all();
    // Room 1 and 3 are filled with girls, room 2 with boys.
    const [girls, boys, moreGirls] = rooms.map((room) =>
      room.beds.map((bed) => bed.registrationId!),
    );

    const wishes = [
      [girls?.[0], girls?.[1]],
      [girls?.[1], girls?.[0]],
      [girls?.[2], moreGirls?.[0]],
      [boys?.[0], girls?.[3]],
    ];

    await models().RoommatePreference.createAndCount(
      wishes
        .filter((pair) => pair[0] && pair[1])
        .map(([fromRegistrationId, toRegistrationId]) => ({
          eventId: this.event.id,
          fromRegistrationId: fromRegistrationId!,
          toRegistrationId: toRegistrationId!,
        })),
    );
  }
}
