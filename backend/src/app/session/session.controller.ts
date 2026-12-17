import { SessionService } from './session.service.js';
import { SessionResource } from './session.resource.js';
import validator from './session.validation.js';
import httpStatus from 'http-status';
import { type Request, type Response } from 'express';
import { BaseController } from '#core/base/BaseController';
import { inject, injectable } from 'inversify';

@injectable()
export class SessionController extends BaseController {
  constructor(
    @inject(SessionService) private readonly sessionService: SessionService,
  ) {
    super();
  }

  async index(req: Request, res: Response) {
    const sessions = await this.sessionService.getSessionsByUserId(
      req.authUserId(),
    );
    const currentId = req.authSession?.id;

    res.resource(
      SessionResource.collection(
        sessions.map((session) => ({
          ...session,
          current: session.id === currentId,
        })),
      ),
    );
  }

  async destroy(req: Request, res: Response) {
    const {
      params: { sessionId },
    } = await req.validate(validator.destroy);

    await this.sessionService.deleteSession(req.authUserId(), sessionId);

    res.sendStatus(httpStatus.NO_CONTENT);
  }

  // Signs out every other session; the current one stays.
  async destroyOthers(req: Request, res: Response) {
    await this.sessionService.revokeUserSessions(
      req.authUserId(),
      req.authSession?.id,
    );

    res.sendStatus(httpStatus.NO_CONTENT);
  }
}
