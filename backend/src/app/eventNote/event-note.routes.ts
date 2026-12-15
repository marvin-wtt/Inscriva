import { auth } from '#core/auth/auth.middleware';
import { guard } from '#core/guard';
import { hasEventPermission } from '#app/event/event.guard';
import { ModuleRouter } from '#core/router/ModuleRouter';
import { controller } from '#core/router/bindController';
import { inject, injectable } from 'inversify';
import { EventNoteService } from './event-note.service.js';
import { EventNoteController } from './event-note.controller.js';

@injectable()
export class EventNoteRouter extends ModuleRouter {
  constructor(
    @inject(EventNoteService)
    private readonly noteService: EventNoteService,
    @inject(EventNoteController)
    private readonly noteController: EventNoteController,
  ) {
    super();
  }

  protected registerBindings() {
    this.bindModel('note', (req, id) => {
      const event = req.modelOrFail('event');
      return this.noteService.getNoteById(event.id, id);
    });
  }

  protected defineRoutes() {
    this.router.use(auth());

    this.router.get(
      '/',
      guard(hasEventPermission('event.notes.view')),
      controller(this.noteController, 'index'),
    );
    this.router.get(
      '/:noteId',
      guard(hasEventPermission('event.notes.view')),
      controller(this.noteController, 'show'),
    );
    this.router.post(
      '/',
      guard(hasEventPermission('event.notes.create')),
      controller(this.noteController, 'store'),
    );
    this.router.patch(
      '/:noteId',
      guard(hasEventPermission('event.notes.edit')),
      controller(this.noteController, 'update'),
    );
    this.router.delete(
      '/:noteId',
      guard(hasEventPermission('event.notes.delete')),
      controller(this.noteController, 'destroy'),
    );
  }
}
