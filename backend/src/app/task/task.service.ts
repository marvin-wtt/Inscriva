import type { Task } from '#core/database/models';
import { sortable } from '#core/database/expressions';
import { found } from '#core/database/found';
import { models } from '#core/database/orm.client';
import { EventManagerService } from '#app/eventManager/event-manager.service';
import ApiError from '#core/router/ApiError';
import httpStatus from 'http-status';
import { inject, injectable } from 'inversify';

/** The assignee is embedded in every task response — see `TaskResource`. */
const tasks = () =>
  models().Task.include('assignee', (assignee) =>
    assignee.include('user').include('invitation'),
  );

interface TaskCreateDto {
  title: string;
  notes?: string | null;
  dueDate?: string | null;
  assigneeId?: string | null;
}

interface TaskUpdateDto {
  title?: string;
  notes?: string | null;
  dueDate?: string | null;
  completed?: boolean;
  assigneeId?: string | null;
}

@injectable()
export class TaskService {
  constructor(
    @inject(EventManagerService)
    private readonly eventManagerService: EventManagerService,
  ) {}

  async getTaskById(eventId: string, id: string) {
    return tasks().where({ id, eventId }).first();
  }

  async queryTasks(eventId: string) {
    return tasks()
      .where({ eventId })
      .orderBy([
        (task, { fns }) => sortable(fns.raw, task.completed).asc(),
        (task) => task.dueDate.asc({ nulls: 'first' }),
        (task) => task.id.asc(),
      ])
      .all();
  }

  async createTask(eventId: string, data: TaskCreateDto) {
    if (data.assigneeId) {
      await this.assertAssigneeBelongsToEvent(eventId, data.assigneeId);
    }

    return tasks().create({ ...data, eventId });
  }

  async updateTaskById(
    eventId: string,
    current: Pick<Task, 'id' | 'dueDate' | 'assigneeId'>,
    data: TaskUpdateDto,
  ) {
    if (data.assigneeId) {
      await this.assertAssigneeBelongsToEvent(eventId, data.assigneeId);
    }

    // A new date or a new assignee earns a fresh reminder.
    const resetReminder =
      (data.dueDate !== undefined && data.dueDate !== current.dueDate) ||
      (data.assigneeId !== undefined && data.assigneeId !== current.assigneeId);

    return found(
      await tasks()
        .where({ id: current.id })
        .updateFirst(resetReminder ? { ...data, reminderSentAt: null } : data),
    );
  }

  async deleteTaskById(id: string) {
    found(await models().Task.where({ id }).deleteFirst());
  }

  private async assertAssigneeBelongsToEvent(
    eventId: string,
    assigneeId: string,
  ) {
    const manager = await this.eventManagerService.getManagerById(
      eventId,
      assigneeId,
    );

    if (manager === null) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid assignee id');
    }
  }
}
