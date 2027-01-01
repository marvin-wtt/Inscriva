import type { Task } from '#core/database/models';
import type { ManagerWithRelationships } from '#app/eventManager/event-manager.resource';

export interface TaskWithAssignee extends Task {
  assignee: ManagerWithRelationships | null;
}
