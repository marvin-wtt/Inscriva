import type { Event, Registration } from '#generated/prisma/client.js';
import prisma from '../client';
import { RoomFactory } from '../factories';
import { eventLocales, forLocales } from './locales';
import { ulid } from '#utils/ulid';

interface RoomData {
  beds: number;
  /** Share of the room's beds to fill, so the planner shows a mixed house. */
  occupancy: number;
  /** Who the room is filled with — the room planner filters candidates alike. */
  occupants: 'f' | 'm' | 'counselor';
}

const BASE_ROOMS: RoomData[] = [
  { beds: 4, occupancy: 1, occupants: 'f' },
  { beds: 4, occupancy: 0.75, occupants: 'm' },
  { beds: 3, occupancy: 0.67, occupants: 'f' },
  { beds: 2, occupancy: 0.5, occupants: 'm' },
  { beds: 2, occupancy: 0.5, occupants: 'f' },
  { beds: 2, occupancy: 0.5, occupants: 'counselor' },
  { beds: 2, occupancy: 0, occupants: 'm' },
];

/**
 * Round-robins the groups against each other, so an international event gets
 * rooms whose occupants come from all of them instead of the rooms filling up
 * group by group in the order the registrations were seeded.
 */
function mixGroups(registrations: Registration[]): Registration[] {
  const queues = new Map<string | null, Registration[]>();
  for (const registration of registrations) {
    const queue = queues.get(registration.group);
    if (queue) {
      queue.push(registration);
    } else {
      queues.set(registration.group, [registration]);
    }
  }

  const mixed: Registration[] = [];
  while (mixed.length < registrations.length) {
    for (const queue of queues.values()) {
      const next = queue.shift();
      if (next) {
        mixed.push(next);
      }
    }
  }

  return mixed;
}

/**
 * Rooms with beds in every state the room planner can show: a full room, partly
 * filled ones, an empty one, and rooms that are consistent in gender and role
 * so the planner's filters have something to work with. Every partly filled
 * room is occupied from the top down, leaving its free beds at the bottom.
 */
export class RoomSeeder {
  constructor(private event: Event) {}

  async seed(): Promise<void> {
    const registrations = await prisma.registration.findMany({
      where: { eventId: this.event.id, status: 'ACCEPTED' },
      orderBy: { createdAt: 'asc' },
    });
    const locales = eventLocales(this.event);

    const queues: Record<RoomData['occupants'], Registration[]> = {
      f: mixGroups(
        registrations.filter(
          (it) => it.role === 'participant' && it.gender === 'f',
        ),
      ),
      m: mixGroups(
        registrations.filter(
          (it) => it.role === 'participant' && it.gender === 'm',
        ),
      ),
      counselor: mixGroups(
        registrations.filter((it) => it.role !== 'participant'),
      ),
    };

    const rooms = [...BASE_ROOMS];

    // Ensure sufficient capacity for every accepted registration,
    // regardless of the generated gender and role distribution.
    for (const occupants of ['f', 'm', 'counselor'] as const) {
      const capacity = rooms
        .filter((room) => room.occupants === occupants)
        .reduce((total, room) => total + room.beds, 0);

      let missingBeds = queues[occupants].length - capacity;
      const maxBeds = occupants === 'counselor' ? 2 : 4;

      while (missingBeds > 0) {
        const beds = Math.min(maxBeds, missingBeds);

        rooms.push({
          beds,
          // Reserve capacity without automatically assigning participants
          // whose gender is unspecified.
          occupancy: 1,
          occupants,
        });

        missingBeds -= beds;
      }
    }

    for (const [index, room] of rooms.entries()) {
      const queue = queues[room.occupants];
      const occupied = Math.round(room.beds * room.occupancy);
      const roomNumber = index + 1;

      const beds = Array.from({ length: room.beds }, (_, bed) => {
        // `shift` runs the queue dry silently on a event with few participants.
        const registration = bed < occupied ? queue.shift() : undefined;

        // Beds are read back in primary key order, so the ids have to be
        // handed out in bed order for the planner to show the occupied ones
        // at the top — the generated default is not monotonic.
        return {
          id: ulid(),
          ...(registration
            ? { registration: { connect: { id: registration.id } } }
            : {}),
        };
      });

      await RoomFactory.create({
        event: { connect: { id: this.event.id } },
        name: forLocales(
          {
            en: `Room ${roomNumber}`,
            fr: `Chambre ${roomNumber}`,
            de: `Zimmer ${roomNumber}`,
          },
          locales,
        ),
        sortOrder: index,
        beds: { create: beds },
      });
    }
  }
}
