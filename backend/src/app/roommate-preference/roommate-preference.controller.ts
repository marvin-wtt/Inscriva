import { RoommatePreferenceService } from './roommate-preference.service.js';
import { RoommatePreferenceResource } from './roommate-preference.resource.js';
import validator from './roommate-preference.validation.js';
import type { Request, Response } from 'express';
import { BaseController } from '#core/base/BaseController';
import { RealtimeService } from '#core/realtime/RealtimeService';
import { inject, injectable } from 'inversify';

@injectable()
export class RoommatePreferenceController extends BaseController {
  constructor(
    @inject(RoommatePreferenceService)
    private readonly preferenceService: RoommatePreferenceService,
    @inject(RealtimeService)
    private readonly realtimeService: RealtimeService,
  ) {
    super();
  }

  async index(req: Request, res: Response) {
    const event = req.modelOrFail('event');
    await req.validate(validator.index);

    const preferences = await this.preferenceService.queryPreferences(event.id);

    res.resource(RoommatePreferenceResource.collection(preferences));
  }

  async update(req: Request, res: Response) {
    const event = req.modelOrFail('event');
    const registration = req.modelOrFail('registration');
    const {
      body: { registrationIds },
    } = await req.validate(validator.update);

    const preferences = await this.preferenceService.replacePreferences(
      event.id,
      registration.id,
      registrationIds,
    );

    // Rows are replaced, so per-row events would refetch ids that are gone.
    void this.realtimeService.emitInvalidation(event.id, 'roommate_preference');

    res.resource(RoommatePreferenceResource.collection(preferences));
  }
}
