import type { ProgramItem } from '#generated/prisma/client';
import type { PublicProgramItem } from '@inscriva/common/entities';
import { JsonResource } from '#core/resource/JsonResource';

// Lists the public fields one by one, so a column added to program items
// stays private until it is added here.
export class PublicProgramItemResource extends JsonResource<
  ProgramItem,
  PublicProgramItem
> {
  transform(): PublicProgramItem {
    return {
      id: this.data.id,
      title: this.data.title,
      description: this.data.description,
      location: this.data.location,
      date: this.data.date ?? null,
      time: this.data.time ?? null,
      duration: this.data.duration ?? null,
      color: this.data.color ?? null,
      plan: this.data.plan as PublicProgramItem['plan'],
    };
  }
}
