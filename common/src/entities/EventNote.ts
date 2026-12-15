import type { Identifiable } from './Identifiable.js';
import type { Translatable } from './Translatable.js';

/** Shared by the API's validation and the form, so both refuse the same input. */
export const EVENT_NOTE_LIMITS = {
  title: 255,
  body: 20_000,
} as const;

export interface EventNote extends Identifiable {
  title: Translatable;
  /** Markdown, per language. */
  body: Translatable | null;
  /** A Material icon name. */
  icon: string;
  /** The group the note is about, by its country code; null for everyone. */
  group: string | null;
  pinned: boolean;
  updatedAt: string;
  updatedBy: { id: string; name: string } | null;
}

export type EventNoteCreateData = Pick<EventNote, 'title' | 'icon'> &
  Partial<Pick<EventNote, 'body' | 'group' | 'pinned'>>;

export type EventNoteUpdateData = Partial<EventNoteCreateData>;
