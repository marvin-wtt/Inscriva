import { UserService } from '#app/user/user.service';
import { TotpService } from './totp.service.js';
import httpStatus from 'http-status';
import validator from './totp.validation.js';
import { TotpResource, TotpRecoveryCodesResource } from './totp.resource.js';
import { type Request, type Response } from 'express';
import { BaseController } from '#core/base/BaseController';
import { inject, injectable } from 'inversify';
import { SessionService } from '#app/session/session.service';
import {
  type SecurityNotice,
  SecurityNoticeMessage,
} from '#app/auth/auth.messages';

@injectable()
export class TotPController extends BaseController {
  constructor(
    @inject(UserService) private readonly userService: UserService,
    @inject(TotpService) private readonly totpService: TotpService,
    @inject(SessionService) private readonly sessionService: SessionService,
  ) {
    super();
  }

  async setup(req: Request, res: Response) {
    const user = await this.userService.getUserByIdOrFail(req.authUserId());

    // Rejects with an error when 2FA is already enabled
    const totp = await this.totpService.generateTOTP(user);

    res.resource(new TotpResource(totp));
  }

  async enable(req: Request, res: Response) {
    const {
      body: { otp },
    } = await req.validate(validator.enable);
    const userId = req.authUserId();

    await this.totpService.validateTOTP(userId, otp);
    if (req.authSession) {
      await this.sessionService.markSecondFactor(req.authSession.id);
    }
    await this.notify(userId, 'twoFactorEnabled');

    res.sendStatus(httpStatus.NO_CONTENT);
  }

  async disable(req: Request, res: Response) {
    const userId = req.authUserId();
    await this.totpService.disableTOTP(userId);
    await this.notify(userId, 'twoFactorDisabled');

    res.status(httpStatus.NO_CONTENT).end();
  }

  async generateRecoveryCodes(req: Request, res: Response) {
    const userId = req.authUserId();
    const codes = await this.totpService.generateRecoveryCodes(userId);
    await this.notify(userId, 'recoveryCodesRegenerated');

    res.resource(new TotpRecoveryCodesResource(codes));
  }

  private async notify(userId: string, notice: SecurityNotice) {
    const user = await this.userService.getUserByIdOrFail(userId);
    await SecurityNoticeMessage.enqueue({ user, notice });
  }
}
