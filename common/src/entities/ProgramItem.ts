import type { Identifiable } from './Identifiable.js';
import type { Translatable } from './Translatable.js';

export interface ProgramItem extends Identifiable {
  title: Translatable;
  /** Shown on the public program. */
  description: Translatable | null;
  /** Team only: never sent to the public program. */
  notes: Translatable | null;
  location: Translatable | null;
  date: string | null;
  time: string | null;
  duration: number | null;
  color: string | null;
  plan: 'a' | 'b' | 'both';
}

/** An item as the public program sends it, without the team's notes. */
export type PublicProgramItem = Omit<ProgramItem, 'notes'>;

export type ProgramItemCreateData = Partial<Omit<ProgramItem, 'id' | 'title'>> &
  Pick<ProgramItem, 'title'>;

export type ProgramItemUpdateData = Partial<ProgramItemCreateData>;
