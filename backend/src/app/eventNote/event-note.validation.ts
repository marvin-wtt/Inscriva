import { z, type ZodType } from 'zod';
import {
  EVENT_NOTE_LIMITS,
  type EventNoteCreateData,
  type EventNoteUpdateData,
} from '@inscriva/common/entities';
import { nullableTranslatable, translatable } from '#core/validation/helper';

const params = z.object({
  eventId: z.ulid(),
  noteId: z.ulid(),
});

// Only a group the event runs; events without groups take none.
const group = (groups: readonly string[]) =>
  z
    .string()
    .refine((value) => groups.includes(value), 'Not a group of the event')
    .nullable();

const fields = (groups: readonly string[]) =>
  z.object({
    title: translatable(z.string().trim().max(EVENT_NOTE_LIMITS.title)),
    body: nullableTranslatable(z.string().max(EVENT_NOTE_LIMITS.body)),
    // A Material icon's ligature name, as the font renders it.
    icon: z
      .string()
      .regex(/^[a-z0-9_]+$/)
      .max(64),
    group: group(groups),
    pinned: z.boolean(),
  });

const show = z.object({ params });

const index = z.object({
  params: z.object({ eventId: z.ulid() }),
});

const store = (groups: readonly string[]) =>
  z.object({
    params: z.object({ eventId: z.ulid() }),
    body: fields(groups).partial({
      body: true,
      group: true,
      pinned: true,
    }) satisfies ZodType<EventNoteCreateData>,
  });

const update = (groups: readonly string[]) =>
  z.object({
    params,
    body: fields(groups).partial() satisfies ZodType<EventNoteUpdateData>,
  });

const destroy = z.object({ params });

export default {
  show,
  index,
  store,
  update,
  destroy,
};
