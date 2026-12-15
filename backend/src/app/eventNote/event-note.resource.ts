import type { EventNote, User } from '#generated/prisma/client';
import type { EventNote as EventNoteData } from '@inscriva/common/entities';
import { JsonResource } from '#core/resource/JsonResource';

export interface EventNoteWithAuthor extends EventNote {
  updatedBy: User | null;
}

export class EventNoteResource extends JsonResource<
  EventNoteWithAuthor,
  EventNoteData
> {
  transform(): EventNoteData {
    return {
      id: this.data.id,
      title: this.data.title,
      body: this.data.body,
      icon: this.data.icon,
      group: this.data.group,
      pinned: this.data.pinned,
      updatedAt: this.data.updatedAt.toISOString(),
      updatedBy: this.data.updatedBy
        ? { id: this.data.updatedBy.id, name: this.data.updatedBy.name }
        : null,
    };
  }
}
