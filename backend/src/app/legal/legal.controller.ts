import { type Request, type Response } from 'express';
import { inject, injectable } from 'inversify';
import httpStatus from 'http-status';
import { BaseController } from '#core/base/BaseController';
import ApiError from '#core/router/ApiError';
import { LegalService } from './legal.service.js';
import { LegalDocumentVersionResource } from './legal.resource.js';
import validator from './legal.validation.js';

@injectable()
export class LegalController extends BaseController {
  constructor(
    @inject(LegalService) private readonly legalService: LegalService,
  ) {
    super();
  }

  /** The current version of every published document. */
  async index(_req: Request, res: Response) {
    const versions = await this.legalService.getCurrentVersions();

    res.resource(LegalDocumentVersionResource.collection(versions));
  }

  async versions(req: Request, res: Response) {
    const {
      params: { type },
    } = await req.validate(validator.versions);

    const versions = await this.legalService.listVersions(type);

    res.resource(LegalDocumentVersionResource.collection(versions));
  }

  async version(req: Request, res: Response) {
    const {
      params: { type, version },
    } = await req.validate(validator.version);

    const found = await this.legalService.getVersion(type, version);
    if (!found) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Version not found');
    }

    res.resource(new LegalDocumentVersionResource(found));
  }

  async publish(req: Request, res: Response) {
    const {
      params: { type },
      body: { content },
    } = await req.validate(validator.publish);

    const version = await this.legalService.publish(type, content);

    res.resource(new LegalDocumentVersionResource(version));
  }
}
