import { type Request, type Response } from 'express';
import { inject, injectable } from 'inversify';
import httpStatus from 'http-status';
import * as contentDisposition from 'content-disposition';
import { BaseController } from '#core/base/BaseController';
import ApiError from '#core/router/ApiError';
import { LegalService } from './legal.service.js';
import { LegalDocumentVersionResource } from './legal.resource.js';
import validator from './legal.validation.js';
import {
  legalDocumentFileName,
  legalDocumentText,
  renderLegalDocumentPdf,
} from './legal.pdf.js';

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
      params: { type, id },
    } = await req.validate(validator.version);

    const found = await this.legalService.getVersion(type, id);
    if (!found) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Version not found');
    }

    res.resource(new LegalDocumentVersionResource(found));
  }

  async pdf(req: Request, res: Response) {
    const {
      params: { type, id },
      query: { locale },
    } = await req.validate(validator.pdf);

    const found = await this.legalService.getVersion(type, id);
    const text = found && legalDocumentText(found, locale);
    if (!found || !text) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Version not found');
    }

    // A version never changes, and the PDF holds nothing but the version.
    res.set({
      'Cache-Control': 'public, max-age=31536000, immutable',
      ETag: `"${found.id}-${locale}"`,
    });
    if (req.fresh) {
      res.status(httpStatus.NOT_MODIFIED).end();
      return;
    }

    res
      .type('application/pdf')
      .set(
        'Content-Disposition',
        contentDisposition.create(legalDocumentFileName(found, locale)),
      )
      .send(await renderLegalDocumentPdf(found, text, locale));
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
