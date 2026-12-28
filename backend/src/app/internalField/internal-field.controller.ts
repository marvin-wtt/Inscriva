import httpStatus from 'http-status';
import type { Request, Response } from 'express';
import { inject, injectable } from 'inversify';
import { BaseController } from '#core/base/BaseController';
import { RealtimeService } from '#core/realtime/RealtimeService';
import { InternalFieldDefinitions } from '#app/internalField/internal-field.definitions';
import { InternalFieldService } from '#app/internalField/internal-field.service';
import { InternalFieldResource } from '#app/internalField/internal-field.resource';
import validator from '#app/internalField/internal-field.validation';

@injectable()
export class InternalFieldController extends BaseController {
  constructor(
    @inject(InternalFieldDefinitions)
    private readonly definitions: InternalFieldDefinitions,
    @inject(InternalFieldService)
    private readonly internalFieldService: InternalFieldService,
    @inject(RealtimeService)
    private readonly realtimeService: RealtimeService,
  ) {
    super();
  }

  async index(req: Request, res: Response) {
    await req.validate(validator.index);
    const event = req.modelOrFail('event');

    const fields = await this.definitions.ofEvent(event.id);

    res.resource(InternalFieldResource.collection(fields));
  }

  async store(req: Request, res: Response) {
    const { body } = await req.validate(validator.store);
    const event = req.modelOrFail('event');

    const field = await this.internalFieldService.createField(event.id, body);

    void this.realtimeService.emit(
      event.id,
      'internal_field',
      field.id,
      'created',
    );

    res.status(httpStatus.CREATED).resource(new InternalFieldResource(field));
  }

  async update(req: Request, res: Response) {
    const { body } = await req.validate(validator.update);
    const event = req.modelOrFail('event');
    const field = req.modelOrFail('internalField');

    const updated = await this.internalFieldService.updateField(
      event,
      field,
      body,
    );

    void this.realtimeService.emit(
      event.id,
      'internal_field',
      updated.id,
      'updated',
    );
    // The columns of a field whose type changed read it elsewhere.
    if (updated.type !== field.type) {
      void this.realtimeService.emitInvalidation(event.id, 'table_template');
    }

    res.resource(new InternalFieldResource(updated));
  }

  async destroy(req: Request, res: Response) {
    await req.validate(validator.destroy);
    const event = req.modelOrFail('event');
    const field = req.modelOrFail('internalField');

    await this.internalFieldService.deleteField(field);

    void this.realtimeService.emit(
      event.id,
      'internal_field',
      field.id,
      'deleted',
    );
    // Its values and columns went with it.
    void this.realtimeService.emitInvalidation(event.id, 'registration');
    void this.realtimeService.emitInvalidation(event.id, 'table_template');

    res.status(httpStatus.NO_CONTENT).send();
  }
}
