import type {
  Chore,
  ChoreAssignment,
  ChoreAssignmentMember,
} from '#core/database/models';

export interface ChoreAssignmentWithRelations extends Omit<
  ChoreAssignment,
  'date'
> {
  /** `YYYY-MM-DD` */
  date: string;
  chore: Chore;
  members: ChoreAssignmentMember[];
}
