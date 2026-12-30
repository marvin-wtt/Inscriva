import type {
  Chore,
  ChoreAssignment,
  ChoreAssignmentMember,
} from '#generated/prisma/client.js';

export interface ChoreAssignmentWithRelations extends Omit<
  ChoreAssignment,
  'date'
> {
  /** `YYYY-MM-DD` */
  date: string;
  chore: Chore;
  members: ChoreAssignmentMember[];
}
