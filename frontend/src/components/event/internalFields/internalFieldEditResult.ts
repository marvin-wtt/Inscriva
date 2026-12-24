import type { InternalFieldCreateData } from '@inscriva/common/entities';

export interface InternalFieldEditResult {
  data: InternalFieldCreateData;
  /** The list a new field gets a column in, or none. */
  listId: string | null;
}
