import type { Chore, ChoreSlot } from '#core/database/models';
import { models } from '#core/database/orm.client';
import { ChoreFactory, ChoreAssignmentFactory } from '../factories';
import { BaseSeeder } from './BaseSeeder';
import { EVENT_IDS } from './ids';
import { eventLocales, forLocales } from './locales';
import { seedDate } from './timeline';

interface ChoreSlotData {
  name: string | Record<string, string>;
  headcount?: number;
  effort?: Chore['effort'];
}

interface ChoreData {
  name: string | Record<string, string>;
  defaultCount?: number;
  supervisorCount?: number;
  eligibility?: Chore['eligibility'];
  effort?: Chore['effort'];
  balanceGroups?: boolean;
  slots?: ChoreSlotData[];
}

interface ChoreAssignmentData {
  /** Index into the event's chore array this occurrence belongs to. */
  choreIndex: number;
  /** Days from the moment the seed ran — not from the event's start. */
  day: number;
  /** Index into the chore's slots. */
  slot?: number;
  rotationUnit: 'PERSON' | 'ROOM';
  /** Accepted registrations to staff it with, taken in order; omit for an
   * unstaffed occurrence (the planner highlights those). */
  memberCount?: number;
  /** Room to staff it with, by index into the event's occupied rooms. */
  roomIndex?: number;
}

// Three months out — every occurrence lands inside the camp week, so this is
// the "all upcoming" case: nothing has happened yet.
const SUMMER_CHORES: ChoreData[] = [
  {
    name: { en: 'Kitchen Duty', fr: 'Service de cuisine' },
    defaultCount: 4,
    eligibility: 'PARTICIPANTS',
    balanceGroups: true,
    slots: [
      {
        name: { en: 'Breakfast', fr: 'Petit-déjeuner' },
        headcount: 2,
        effort: 'LIGHT',
      },
      { name: { en: 'Lunch', fr: 'Déjeuner' } },
      { name: { en: 'Dinner', fr: 'Dîner' } },
    ],
  },
  {
    name: { en: 'Dishwashing', fr: 'Vaisselle' },
    defaultCount: 2,
    supervisorCount: 1,
    effort: 'HEAVY',
    slots: [
      { name: { en: 'After lunch', fr: 'Après le déjeuner' } },
      { name: { en: 'After dinner', fr: 'Après le dîner' } },
    ],
  },
  {
    name: { en: 'Trash & Recycling', fr: 'Poubelles et recyclage' },
    defaultCount: 2,
    effort: 'LIGHT',
  },
  {
    name: { en: 'Night Watch', fr: 'Veille de nuit' },
    defaultCount: 1,
    eligibility: 'STAFF',
    effort: 'HEAVY',
  },
];

const SUMMER_ASSIGNMENTS: ChoreAssignmentData[] = [
  {
    choreIndex: 0,
    day: 95,
    slot: 1,
    rotationUnit: 'ROOM',
    roomIndex: 0,
  },
  {
    choreIndex: 0,
    day: 96,
    slot: 2,
    rotationUnit: 'PERSON',
    memberCount: 4,
  },
  {
    choreIndex: 0,
    day: 97,
    slot: 0,
    rotationUnit: 'ROOM',
    roomIndex: 1,
  },
  {
    choreIndex: 1,
    day: 95,
    slot: 1,
    rotationUnit: 'PERSON',
    memberCount: 2,
  },
  {
    choreIndex: 1,
    day: 96,
    slot: 0,
    rotationUnit: 'PERSON',
    memberCount: 2,
  },
  // Unstaffed — the roster highlights this one until someone picks it up.
  { choreIndex: 2, day: 96, rotationUnit: 'PERSON' },
  {
    choreIndex: 2,
    day: 99,
    rotationUnit: 'PERSON',
    memberCount: 2,
  },
];

// Started two days ago: gives the roster both a past occurrence (tucked
// behind the "past duties" toggle) and upcoming ones, in the same event.
const CITY_CHORES: ChoreData[] = [
  {
    name: 'Küchendienst',
    defaultCount: 3,
    slots: [{ name: 'Mittagessen' }, { name: 'Abendessen' }],
  },
  { name: 'Gemeinschaftsraum aufräumen', defaultCount: 2, effort: 'LIGHT' },
];

const CITY_ASSIGNMENTS: ChoreAssignmentData[] = [
  {
    choreIndex: 0,
    day: -2,
    slot: 1,
    rotationUnit: 'PERSON',
    memberCount: 3,
  },
  { choreIndex: 1, day: -1, rotationUnit: 'PERSON' },
  // Today's roster, for the dashboard's duties card.
  {
    choreIndex: 0,
    day: 0,
    slot: 0,
    rotationUnit: 'PERSON',
    memberCount: 3,
  },
  { choreIndex: 1, day: 0, rotationUnit: 'PERSON' },
  {
    choreIndex: 0,
    day: 1,
    slot: 0,
    rotationUnit: 'PERSON',
    memberCount: 3,
  },
  { choreIndex: 1, day: 3, rotationUnit: 'ROOM', roomIndex: 0 },
];

class ChoreSeeder extends BaseSeeder {
  name(): string {
    return 'chore';
  }

  async run(): Promise<void> {
    await this.seedEvent(EVENT_IDS.summer, SUMMER_CHORES, SUMMER_ASSIGNMENTS);
    await this.seedEvent(EVENT_IDS.city, CITY_CHORES, CITY_ASSIGNMENTS);
  }

  private async seedEvent(
    eventId: string,
    chores: ChoreData[],
    assignments: ChoreAssignmentData[],
  ): Promise<void> {
    const event = await models().Event.where({ id: eventId }).firstOrThrow();
    const locales = eventLocales(event);

    const createdChores: (Chore & { slots: ChoreSlot[] })[] = [];
    for (const [index, chore] of chores.entries()) {
      const slots = chore.slots ?? [];
      createdChores.push(
        await ChoreFactory.create({
          eventId,
          name: forLocales(chore.name, locales),
          sortOrder: index,
          defaultCount: chore.defaultCount,
          supervisorCount: chore.supervisorCount,
          eligibility: chore.eligibility,
          effort: chore.effort,
          balanceGroups: chore.balanceGroups,
          // An empty list is refused.
          slots: slots.length
            ? (relation) =>
                relation.create(
                  slots.map((slot, sortOrder) => ({
                    name: forLocales(slot.name, locales),
                    headcount: slot.headcount,
                    effort: slot.effort,
                    sortOrder,
                  })),
                )
            : undefined,
        }),
      );
    }

    const registrations = await models()
      .Registration.where({ eventId, status: 'ACCEPTED' })
      .orderBy((row) => row.createdAt.asc())
      .all();
    const rooms = await models()
      .Room.where({ eventId })
      .include('beds')
      .orderBy((row) => row.sortOrder.asc())
      .all();
    const occupiedRooms = rooms.filter((room) =>
      room.beds.some((bed) => bed.registrationId !== null),
    );

    let participantCursor = 0;
    for (const assignment of assignments) {
      const chore = createdChores[assignment.choreIndex];
      if (!chore) {
        continue;
      }

      let registrationIds: string[] = [];
      if (assignment.roomIndex !== undefined) {
        const room = occupiedRooms[assignment.roomIndex];
        registrationIds =
          room?.beds
            .map((bed) => bed.registrationId)
            .filter((id) => id !== null) ?? [];
      } else if (assignment.memberCount) {
        registrationIds = registrations
          .slice(participantCursor, participantCursor + assignment.memberCount)
          .map((registration) => registration.id);
        participantCursor += assignment.memberCount;
      }

      const slot =
        assignment.slot !== undefined
          ? chore.slots[assignment.slot]
          : undefined;
      await ChoreAssignmentFactory.create({
        eventId,
        choreId: chore.id,
        rotationUnit: assignment.rotationUnit,
        date: seedDate(assignment.day).toISOString().slice(0, 10),
        ...(slot ? { slotId: slot.id } : {}),
        members: registrationIds.length
          ? (members) =>
              members.create(
                registrationIds.map((registrationId) => ({ registrationId })),
              )
          : undefined,
      });
    }
  }
}

export default new ChoreSeeder();
