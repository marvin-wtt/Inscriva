import type { Chore, ChoreSlot } from '#core/database/models';

export interface ChoreWithSlots extends Chore {
  slots: ChoreSlot[];
}
