import type { Identifiable, Room, Bed } from '@inscriva/common/entities';

export interface Roommate extends Identifiable {
  name: string;
  age?: number | undefined;
  gender?: string | undefined;
  group?: string | undefined;
  participant?: boolean | undefined;
  role?: string | undefined;
}

interface BedWithRoommate extends Omit<Bed, 'registrationId'> {
  person: Roommate | null;
}

/** Someone with a bed, as a swap partner for a bed elsewhere. */
export interface PlacedRoommate {
  person: Roommate;
  roomId: string;
  roomName: string;
  bedId: string;
}

export interface RoomWithRoommates extends Omit<Room, 'beds'> {
  beds: BedWithRoommate[];
}
