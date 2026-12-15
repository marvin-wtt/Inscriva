import httpStatus from 'http-status';
import type { Request, Response } from 'express';
import { inject, injectable } from 'inversify';
import { BaseController } from '#core/base/BaseController';
import { RealtimeService } from '#core/realtime/RealtimeService';
import { EventNoteService } from './event-note.service.js';
import { EventNoteResource } from './event-note.resource.js';
import validator from './event-note.validation.js';

@injectable()
export class EventNoteController extends BaseController {
  constructor(
    @inject(EventNoteService)
    private readonly noteService: EventNoteService,
    @inject(RealtimeService)
    private readonly realtimeService: RealtimeService,
  ) {
    super();
  }

  async show(req: Request, res: Response) {
    await req.validate(validator.show);

    res.resource(new EventNoteResource(req.modelOrFail('note')));
  }

  async index(req: Request, res: Response) {
    await req.validate(validator.index);
    const event = req.modelOrFail('event');

    const notes = await this.noteService.queryNotes(event.id);

    res.resource(EventNoteResource.collection(notes));
  }

  async store(req: Request, res: Response) {
    const event = req.modelOrFail('event');
    const { body } = await req.validate(validator.store(event.countries));

    const note = await this.noteService.createNote(
      event.id,
      req.authUserId(),
      body,
    );

    void this.realtimeService.emit(event.id, 'note', note.id, 'created');

    res.status(httpStatus.CREATED).resource(new EventNoteResource(note));
  }

  async update(req: Request, res: Response) {
    const event = req.modelOrFail('event');
    const { body } = await req.validate(validator.update(event.countries));

    const note = await this.noteService.updateNoteById(
      req.modelOrFail('note').id,
      req.authUserId(),
      body,
    );

    void this.realtimeService.emit(event.id, 'note', note.id, 'updated');

    res.resource(new EventNoteResource(note));
  }

  async destroy(req: Request, res: Response) {
    await req.validate(validator.destroy);
    const event = req.modelOrFail('event');
    const note = req.modelOrFail('note');

    await this.noteService.deleteNoteById(note.id);

    void this.realtimeService.emit(event.id, 'note', note.id, 'deleted');

    res.status(httpStatus.NO_CONTENT).send();
  }
}
