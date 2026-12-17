import { UserService } from '#app/user/user.service';
import { PasskeyService } from './passkey.service.js';
import httpStatus from 'http-status';
import validator from './passkey.validation.js';
import { PasskeyOptionsResource, PasskeyResource } from './passkey.resource.js';
import { type Request, type Response } from 'express';
import { BaseController } from '#core/base/BaseController';
import { inject, injectable } from 'inversify';
import { SessionService } from '#app/session/session.service';
import { SecurityNoticeMessage } from '#app/auth/auth.messages';

@injectable()
export class PasskeyController extends BaseController {
  constructor(
    @inject(UserService) private readonly userService: UserService,
    @inject(PasskeyService) private readonly passkeyService: PasskeyService,
    @inject(SessionService) private readonly sessionService: SessionService,
  ) {
    super();
  }

  async index(req: Request, res: Response) {
    const passkeys = await this.passkeyService.getPasskeysByUserId(
      req.authUserId(),
    );

    res.resource(PasskeyResource.collection(passkeys));
  }

  async registrationOptions(req: Request, res: Response) {
    const user = await this.userService.getUserByIdOrFail(req.authUserId());

    const options = await this.passkeyService.generateRegistrationOptions(user);

    res.resource(new PasskeyOptionsResource(options));
  }

  async registrationVerify(req: Request, res: Response) {
    const {
      body: { response, name, automatic },
    } = await req.validate(validator.registrationVerify);

    // No recentAuth() here: the challenge is bound to the user and only
    // issued by `registrationOptions`, which requires it.
    const user = await this.userService.getUserByIdOrFail(req.authUserId());
    const passkey = await this.passkeyService.verifyRegistration(
      user,
      response,
      name,
      automatic,
    );
    if (req.authSession) {
      await this.sessionService.markSecondFactor(req.authSession.id);
    }
    await SecurityNoticeMessage.enqueue({ user, notice: 'passkeyAdded' });

    res.status(httpStatus.CREATED).resource(new PasskeyResource(passkey));
  }

  async update(req: Request, res: Response) {
    const {
      params: { passkeyId },
      body: { name },
    } = await req.validate(validator.update);

    const passkey = await this.passkeyService.renamePasskey(
      req.authUserId(),
      passkeyId,
      name,
    );

    res.resource(new PasskeyResource(passkey));
  }

  async destroy(req: Request, res: Response) {
    const {
      params: { passkeyId },
    } = await req.validate(validator.destroy);

    const user = await this.userService.getUserByIdOrFail(req.authUserId());
    await this.passkeyService.deletePasskey(user.id, passkeyId);
    await SecurityNoticeMessage.enqueue({ user, notice: 'passkeyRemoved' });

    res.sendStatus(httpStatus.NO_CONTENT);
  }
}
