import type { Request, Response } from 'express';
import httpStatus from 'http-status';
import { inject, injectable } from 'inversify';
import { BaseController } from '#core/base/BaseController';
import { FeaturePauseService } from './feature-pause.service.js';
import {
  FeaturePauseDetailsResource,
  FeaturePauseResource,
} from './feature-pause.resource.js';
import validator from './feature-pause.validation.js';

@injectable()
export class FeaturePauseController extends BaseController {
  constructor(
    @inject(FeaturePauseService)
    private readonly featurePauseService: FeaturePauseService,
  ) {
    super();
  }

  // Public: the app hides paused entry points before anyone signs in.
  async index(_req: Request, res: Response) {
    const pauses = await this.featurePauseService.paused();

    res.resource(FeaturePauseResource.collection(pauses));
  }

  async adminIndex(_req: Request, res: Response) {
    const pauses = await this.featurePauseService.paused();

    res.resource(FeaturePauseDetailsResource.collection(pauses));
  }

  async pause(req: Request, res: Response) {
    const {
      params: { feature },
      body: { note },
    } = await req.validate(validator.pause);

    const pause = await this.featurePauseService.pause(
      feature,
      note,
      req.authUserId(),
    );

    res.resource(new FeaturePauseDetailsResource(pause));
  }

  async resume(req: Request, res: Response) {
    const {
      params: { feature },
    } = await req.validate(validator.resume);

    await this.featurePauseService.resume(feature);

    res.sendStatus(httpStatus.NO_CONTENT);
  }
}
